from boto3.dynamodb.types import TypeSerializer
from copy import deepcopy
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4
import time

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

from app.data.seed_data import (
    SIMULATION_AS_OF,
    seed_accessibility_features,
    seed_incidents,
    seed_occupancy_history,
    seed_places,
    seed_route_edges,
    seed_zones,
)
from app.models.domain import Incident, OccupancySample, RouteEdge, Zone
from app.repositories.base import FestivalRepositoryProtocol
from app.repositories.dynamodb_serialization import (
    incident_from_item,
    incident_to_item,
    occupancy_from_item,
    occupancy_to_item,
    zone_from_item,
    zone_to_item,
)

def _serialize_item(item: dict) -> dict:
    """Serialize a Python dictionary for low-level DynamoDB requests."""

    serializer = TypeSerializer()
    return {
        key: serializer.serialize(value)
        for key, value in item.items()
    }

class DynamoDBRepository(FestivalRepositoryProtocol):
    """Persistent FestivalSense repository backed by DynamoDB."""

    TABLE_NAME = "FestiSenseData"
    SEED_VERSION = "v1"
    SEED_LEASE_SECONDS = 300

    def __init__(
        self,
        table_name: str = TABLE_NAME,
        region_name: str = "ap-southeast-2",
        endpoint_url: str | None = None,
        table=None,
        initialize: bool = True,
    ) -> None:
        self.table_name = table_name

        if table is not None:
            self.table = table
        else:
            dynamodb = boto3.resource(
                "dynamodb",
                region_name=region_name,
                endpoint_url=endpoint_url,
            )
            self.table = dynamodb.Table(table_name)
        
        self.client = boto3.client(
                "dynamodb",
                region_name=region_name,
                endpoint_url=endpoint_url,
        )


        self.places = seed_places()
        self.accessibility_features = seed_accessibility_features()
        self.route_edges: list[RouteEdge] = seed_route_edges()
        self.as_of = SIMULATION_AS_OF

        if initialize:
            self.initialize_seed_data()

    @staticmethod
    def _is_conditional_failure(error: ClientError) -> bool:
        return (
            error.response.get("Error", {}).get("Code")
            == "ConditionalCheckFailedException"
        )

    def _put_if_absent(self, item: dict[str, Any]) -> bool:
        """Insert an item only when its primary key does not exist."""

        try:
            self.table.put_item(
                Item=item,
                ConditionExpression=(
                    "attribute_not_exists(PK) AND "
                    "attribute_not_exists(SK)"
                ),
            )
            return True
        except ClientError as error:
            if self._is_conditional_failure(error):
                return False
            raise

    def _get_item(self, pk: str, sk: str) -> dict | None:
        response = self.table.get_item(
            Key={"PK": pk, "SK": sk},
            ConsistentRead=True,
        )
        return response.get("Item")

    def _query_partition(self, pk: str) -> list[dict]:
        """Read all records for one partition."""

        items: list[dict] = []
        last_key = None

        while True:
            kwargs = {
                "KeyConditionExpression": Key("PK").eq(pk),
                "ConsistentRead": True,
            }

            if last_key:
                kwargs["ExclusiveStartKey"] = last_key

            response = self.table.query(**kwargs)
            items.extend(response.get("Items", []))

            last_key = response.get("LastEvaluatedKey")
            if not last_key:
                break

        return items

    def _query_entity_index(self, entity_type: str) -> list[dict]:
        """Query the GSI for zones or incidents."""

        items: list[dict] = []
        last_key = None

        while True:
            kwargs = {
                "IndexName": "GSI1",
                "KeyConditionExpression": Key("GSI1PK").eq(
                    f"ENTITY#{entity_type.upper()}"
                ),
            }

            if last_key:
                kwargs["ExclusiveStartKey"] = last_key

            response = self.table.query(**kwargs)
            items.extend(response.get("Items", []))

            last_key = response.get("LastEvaluatedKey")
            if not last_key:
                break

        return items

    

    

    def _claim_seed_lease(self, marker_key: dict[str, str], owner_id: str) -> None:
        """Claim a new seed run or take over an expired run atomically."""

        now = int(time.time())
        try:
            self.table.update_item(
                Key=marker_key,
                UpdateExpression=(
                    "SET #status = :in_progress, owner_id = :owner, "
                    "lease_until = :lease_until, "
                    "started_at = if_not_exists(started_at, :started_at)"
                ),
                ConditionExpression=(
                    "attribute_not_exists(PK) OR "
                    "(#status = :in_progress AND lease_until < :now)"
                ),
                ExpressionAttributeNames={"#status": "status"},
                ExpressionAttributeValues={
                    ":in_progress": "IN_PROGRESS",
                    ":owner": owner_id,
                    ":lease_until": now + self.SEED_LEASE_SECONDS,
                    ":now": now,
                    ":started_at": datetime.now(timezone.utc).isoformat(),
                },
            )
        except ClientError as error:
            if self._is_conditional_failure(error):
                raise RuntimeError(
                    "DynamoDB seed initialization is already running. "
                    "Wait for its lease to expire before recovery."
                ) from error
            raise

    def _renew_seed_lease(self, marker_key: dict[str, str], owner_id: str) -> None:
        """Extend the lease only while this process still owns it."""

        now = int(time.time())
        try:
            self.table.update_item(
                Key=marker_key,
                UpdateExpression="SET lease_until = :lease_until",
                ConditionExpression="owner_id = :owner AND lease_until >= :now",
                ExpressionAttributeValues={
                    ":owner": owner_id,
                    ":now": now,
                    ":lease_until": now + self.SEED_LEASE_SECONDS,
                },
            )
        except ClientError as error:
            if self._is_conditional_failure(error):
                raise RuntimeError(
                    "DynamoDB seed initialization lease was lost. "
                    "This process will not continue writing seed records."
                ) from error
            raise

    def _seed_put(
        self,
        marker_key: dict[str, str],
        owner_id: str,
        item: dict[str, Any],
    ) -> None:
        """Insert a seed item atomically while this worker owns the lease.

        The lease check and conditional seed Put are one DynamoDB transaction.
        DynamoDB AttributeValues for the condition are supplied explicitly in
        low-level client format to avoid nested or double serialization.
        """
        self._renew_seed_lease(marker_key, owner_id)

        transact_items = [
            {
                "ConditionCheck": {
                    "TableName": self.table_name,
                    "Key": {
                        "PK": {"S": marker_key["PK"]},
                        "SK": {"S": marker_key["SK"]},
                    },
                    "ConditionExpression": "owner_id = :owner",
                    "ExpressionAttributeValues": {
                        ":owner": {"S": owner_id},
                    },
                }
            },
            {
                "Put": {
                    "TableName": self.table_name,
                    "Item": _serialize_item(item),
                    "ConditionExpression": (
                        "attribute_not_exists(PK) AND "
                        "attribute_not_exists(SK)"
                    ),
                }
            },
        ]

        try:
            self.client.transact_write_items(
                TransactItems=transact_items
            )
        except ClientError as error:
            error_code = error.response.get("Error", {}).get("Code")
            if error_code != "TransactionCanceledException":
                raise

            reasons = error.response.get("CancellationReasons", [])
            lease_reason = (
                reasons[0].get("Code") if len(reasons) > 0 else None
            )
            put_reason = (
                reasons[1].get("Code") if len(reasons) > 1 else None
            )

            if lease_reason == "ConditionalCheckFailed":
                raise RuntimeError(
                     "DynamoDB seed initialization lease was lost. "
                     "This process will not continue writing seed records."
                     
                ) from error

            if put_reason == "ConditionalCheckFailed":
                # A previous/restarted seed run already inserted this item.
                return

            raise RuntimeError(
                "DynamoDB seed transaction failed. "
                f"Cancellation reasons: {reasons}. "
                f"AWS error: {error.response.get('Error', {})}"
            ) from error

    def initialize_seed_data(self) -> None:
        """Initialize seed records under an expiring, single-owner lease."""

        marker_key = {"PK": "META", "SK": f"SEED#{self.SEED_VERSION}"}
        marker = self._get_item(marker_key["PK"], marker_key["SK"])

        if marker and marker.get("status") == "COMPLETE":
            self._load_as_of()
            return

        owner_id = str(uuid4())
        self._claim_seed_lease(marker_key, owner_id)

        for zone in seed_zones():
            self._seed_put(marker_key, owner_id, zone_to_item(zone))
            self._seed_put(
                marker_key,
                owner_id,
                {
                    "PK": f"ZONE_CODE#{zone.code.strip().upper()}",
                    "SK": "UNIQUE",
                    "zone_id": zone.id,
                },
            )

        for zone_id, samples in seed_occupancy_history(seed_zones()).items():
            for sample in samples:
                self._seed_put(
                    marker_key,
                    owner_id,
                    occupancy_to_item(zone_id, sample),
                )

        for incident in seed_incidents():
            self._seed_put(marker_key, owner_id, incident_to_item(incident))

        self._seed_put(
            marker_key,
            owner_id,
            {"PK": "META", "SK": "COUNTERS", "incident_counter": 103},
        )

        now = int(time.time())
        try:
            self.table.update_item(
                Key=marker_key,
                UpdateExpression=(
                    "SET #status = :complete, completed_at = :completed_at "
                    "REMOVE owner_id, lease_until"
                ),
                ConditionExpression="owner_id = :owner AND lease_until >= :now",
                ExpressionAttributeNames={"#status": "status"},
                ExpressionAttributeValues={
                    ":complete": "COMPLETE",
                    ":completed_at": datetime.now(timezone.utc).isoformat(),
                    ":owner": owner_id,
                    ":now": now,
                },
            )
        except ClientError as error:
            if self._is_conditional_failure(error):
                raise RuntimeError(
                    "DynamoDB seed initialization lost its lease before "
                    "completion. A later process can recover after expiry."
                ) from error
            raise

        self._load_as_of()

    def _load_as_of(self) -> None:
        """Load the latest persisted simulation timestamp."""

        latest = self.as_of

        for item in self._query_entity_index("ZONE"):
            zone_id = item.get("id")
            if not zone_id:
                continue

            history = self.get_occupancy_history(zone_id)
            if history and history[-1].observed_at > latest:
                latest = history[-1].observed_at

        self.as_of = latest


    # Zone operations
    # --------------------------------------------------

    def list_zones(self) -> list[Zone]:
        """Return all festival zones."""

        items = self._query_entity_index("ZONE")

        zones = [
            zone_from_item(item)
            for item in items
            if item.get("SK") == "PROFILE"
        ]

        return sorted(zones, key=lambda zone: zone.id)

    def get_zone(self, zone_id: str) -> Zone | None:
        """Retrieve a zone by its ID."""

        item = self._get_item(
            f"ZONE#{zone_id}",
            "PROFILE",
        )

        if item is None:
            return None

        return zone_from_item(item)

    def create_zone_if_absent(self, zone: Zone) -> bool:
        """Atomically create a zone with a unique ID and code."""

        normalized_code = zone.code.strip().upper()

        new_zone = deepcopy(zone)
        new_zone.version = 1

        client = self.table.meta.client

        try:
            client.transact_write_items(
                TransactItems=[
                    {
                        "Put": {
                            "TableName": self.table_name,
                            "Item": _serialize_item(
                                zone_to_item(new_zone)
                            ),
                            "ConditionExpression": (
                                "attribute_not_exists(PK) AND "
                                "attribute_not_exists(SK)"
                            ),
                        }
                    },
                    {
                        "Put": {
                            "TableName": self.table_name,
                            "Item": _serialize_item(
                                {
                                    "PK": f"ZONE_CODE#{normalized_code}",
                                    "SK": "UNIQUE",
                                    "zone_id": new_zone.id,
                                }
                            ),
                            "ConditionExpression": (
                                "attribute_not_exists(PK) AND "
                                "attribute_not_exists(SK)"
                            ),
                        }
                    },
                ]
            )

            return True

        except ClientError as error:
            error_code = error.response.get("Error", {}).get("Code")

            if error_code == "TransactionCanceledException":
                reasons = error.response.get("CancellationReasons", [])

                if any(
                    reason.get("Code") == "ConditionalCheckFailed"
                    for reason in reasons
                ):
                    return False

            if error_code == "ConditionalCheckFailedException":
                return False

            raise

    def save_zone(self, zone: Zone) -> None:
        """Save a zone only when its stored version matches."""

        updated_zone = deepcopy(zone)
        updated_zone.version = zone.version + 1

        try:
            self.table.put_item(
                Item=zone_to_item(updated_zone),
                ConditionExpression=(
                    "attribute_exists(PK) AND "
                    "attribute_exists(SK) AND "
                    "#version = :expected_version"
                ),
                ExpressionAttributeNames={
                    "#version": "version",
                },
                ExpressionAttributeValues={
                    ":expected_version": zone.version,
                },
            )

        except ClientError as error:
            if self._is_conditional_failure(error):
                raise ValueError(
                    f"Zone {zone.id} was modified by another operation "
                    "or does not exist."
                ) from error

            raise

    # --------------------------------------------------
    # Occupancy operations
    # --------------------------------------------------

    def get_occupancy_history(
        self,
        zone_id: str,
    ) -> list[OccupancySample]:
        """Return the latest 24 occupancy samples for a zone."""

        items = self._query_partition(f"ZONE#{zone_id}")

        occupancy_items = [
            item
            for item in items
            if item.get("SK", "").startswith("OCCUPANCY#")
        ]

        occupancy_items.sort(key=lambda item: item["SK"])

        return [
            occupancy_from_item(item)
            for item in occupancy_items[-24:]
        ]

    def record_occupancy(
        self,
        zone_id: str,
        sample: OccupancySample,
    ) -> Zone | None:
        """Atomically update zone occupancy and store its history sample."""

        zone_key = f"ZONE#{zone_id}"
        sample_item = occupancy_to_item(zone_id, sample)

        for attempt in range(5):
            current = self.get_zone(zone_id)

            if current is None:
                return None

            # Make repeated requests with the same timestamp idempotent.
            existing_sample = self._get_item(
                sample_item["PK"],
                sample_item["SK"],
            )

            if existing_sample is not None:
                if (
                    int(existing_sample["occupancy"]) == sample.occupancy
                    and existing_sample.get("source") == sample.source
                ):
                    return current

                raise ValueError(
                    "An occupancy sample already exists for this "
                    "zone and timestamp with different values."
                )

            updated = deepcopy(current)
            updated.occupancy = sample.occupancy
            updated.total_footfall = max(
                current.total_footfall,
                sample.occupancy,
            )
            updated.version = current.version + 1

            try:
                self.client.transact_write_items(
                    TransactItems=[
                        {
                            "Update": {
                                "TableName": self.table_name,
                                "Key": _serialize_item(
                                    {
                                        "PK": zone_key,
                                        "SK": "PROFILE",
                                    }
                                ),
                                "UpdateExpression": (
                                    "SET occupancy = :new_occupancy, "
                                    "total_footfall = :new_footfall, "
                                    "#version = :new_version"
                                ),
                                "ConditionExpression": (
                                    "#version = :old_version"
                                ),
                                "ExpressionAttributeNames": {
                                    "#version": "version",
                                },
                                "ExpressionAttributeValues": _serialize_item(
                                    {
                                        ":new_occupancy": updated.occupancy,
                                        ":new_footfall": updated.total_footfall,
                                        ":new_version": updated.version,
                                        ":old_version": current.version,
                                    }
                                ),
                            }
                        },
                        {
                            "Put": {
                                "TableName": self.table_name,
                                "Item": _serialize_item(sample_item),
                                "ConditionExpression": (
                                    "attribute_not_exists(PK) AND "
                                    "attribute_not_exists(SK)"
                                ),
                            }
                        },
                    ]
                )

                if sample.observed_at > self.as_of:
                    self.as_of = sample.observed_at

                return updated

            except ClientError as error:
                code = error.response.get("Error", {}).get("Code", "")

                if code != "TransactionCanceledException":
                    raise

                # Another request may have updated the zone or inserted
                # the same timestamp. Re-read before retrying.
                existing_sample = self._get_item(
                    sample_item["PK"],
                    sample_item["SK"],
                )

                if existing_sample is not None:
                    if (
                        int(existing_sample["occupancy"]) == sample.occupancy
                        and existing_sample.get("source") == sample.source
                    ):
                        return self.get_zone(zone_id)

                    raise ValueError(
                        "Conflicting occupancy sample already exists."
                    )

                if attempt == 4:
                    raise RuntimeError(
                        "Could not record occupancy after repeated "
                        "concurrent updates."
                    ) from error

        raise RuntimeError("Occupancy update failed.")


    # --------------------------------------------------
    # Incident operations
    # --------------------------------------------------

    def list_incidents(self) -> list[Incident]:
        """Return all persisted incidents."""

        items = self._query_entity_index("INCIDENT")

        incidents = [
            incident_from_item(item)
            for item in items
            if item.get("SK") == "PROFILE"
        ]

        return sorted(
            incidents,
            key=lambda incident: incident.reported_at,
            reverse=True,
        )

    def get_incident(self, incident_id: str) -> Incident | None:
        """Retrieve an incident by its ID."""

        item = self._get_item(
            f"INCIDENT#{incident_id}",
            "PROFILE",
        )

        if item is None:
            return None

        return incident_from_item(item)

    def create_incident(self, incident: Incident) -> None:
        """Create an incident without overwriting an existing one."""

        new_incident = deepcopy(incident)
        new_incident.version = 1

        created = self._put_if_absent(
            incident_to_item(new_incident)
        )

        if not created:
            raise ValueError(
                f"Incident {incident.id} already exists."
            )

    def save_incident(self, incident: Incident) -> bool:
        """Save an incident only when its stored version matches."""

        updated_incident = deepcopy(incident)
        updated_incident.version = incident.version + 1

        try:
            self.table.put_item(
                Item=incident_to_item(updated_incident),
                ConditionExpression=(
                    "attribute_exists(PK) AND "
                    "attribute_exists(SK) AND "
                    "#version = :expected_version"
                ),
                ExpressionAttributeNames={
                    "#version": "version",
                },
                ExpressionAttributeValues={
                    ":expected_version": incident.version,
                },
            )

            return True

        except ClientError as error:
            if self._is_conditional_failure(error):
                return False

            raise

    def next_incident_id(self) -> str:
        """Atomically allocate the next incident ID."""

        response = self.table.update_item(
            Key={
                "PK": "META",
                "SK": "COUNTERS",
            },
            UpdateExpression=(
                "SET incident_counter = incident_counter + :one"
            ),
            ConditionExpression="attribute_exists(incident_counter)",
            ExpressionAttributeValues={
                ":one": 1,
            },
            ReturnValues="UPDATED_NEW",
        )

        counter = int(
            response["Attributes"]["incident_counter"]
        )

        return f"INC-{counter}"
