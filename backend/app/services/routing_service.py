
import heapq
from collections import defaultdict

from app.core.errors import RouteUnavailableError
from app.models.domain import RouteEdge
from app.repositories.base import FestivalRepositoryProtocol
from app.schemas.routes import (
    RecommendedRoute,
    RouteRecommendationRequest,
    RouteRecommendationResponse,
    RouteStep,
)
from app.services.zone_service import ZoneService


class RoutingService:
    def __init__(
        self,
        repository: FestivalRepositoryProtocol,
        zones: ZoneService,
    ) -> None:
        self.repository = repository
        self.zones = zones

    def _available_nodes(self) -> set[str]:
        entrance_nodes = {
            feature["id"]
            for feature in self.repository.accessibility_features
            if feature.get("feature_type") == "entrance"
        }

        zone_nodes = {
            zone.id for zone in self.repository.list_zones()
        }

        place_nodes = {
            place["id"] for place in self.repository.places
        }

        return zone_nodes | place_nodes | entrance_nodes

    def _adjacency(self) -> dict[str, list[RouteEdge]]:
        graph: dict[str, list[RouteEdge]] = defaultdict(list)

        for edge in self.repository.route_edges:
            graph[edge.from_id].append(edge)

            graph[edge.to_id].append(
                RouteEdge(
                    from_id=edge.to_id,
                    to_id=edge.from_id,
                    distance_meters=edge.distance_meters,
                    duration_minutes=edge.duration_minutes,
                    accessible=edge.accessible,
                    instruction=f"Continue from {edge.to_id} toward {edge.from_id}.",
                    exposure_zone_id=edge.exposure_zone_id,
                )
            )

        return graph

    def _exposure(self, edge: RouteEdge) -> float:
        if edge.exposure_zone_id:
            zone = self.repository.get_zone(edge.exposure_zone_id)

            if zone is not None:
                return self.zones.density_pct(zone)

        return 0.0

    def _edge_cost(self, edge: RouteEdge, preference: str) -> float:
        exposure = self._exposure(edge) / 100

        if preference == "least_crowded":
            return edge.duration_minutes * (1 + exposure * 4)

        if preference == "family":
            return (
                edge.duration_minutes * (1 + exposure * 2)
                + (0 if edge.accessible else 8)
            )

        if preference == "accessibility":
            return edge.duration_minutes + (
                0 if edge.accessible else 1_000
            )

        if preference == "emergency":
            return edge.duration_minutes

        if preference == "optimal":
            return edge.duration_minutes * (1 + exposure)

        return edge.duration_minutes

    def _find_path(
        self,
        origin_id: str,
        destination_id: str,
        preference: str,
        accessibility_required: bool,
    ) -> list[RouteEdge]:
        graph = self._adjacency()

        queue: list[
            tuple[float, int, str, list[RouteEdge]]
        ] = [(0.0, 0, origin_id, [])]

        best: dict[str, float] = {origin_id: 0.0}
        sequence = 0

        while queue:
            cost, _, node_id, path = heapq.heappop(queue)

            if node_id == destination_id:
                return path

            if cost > best.get(node_id, float("inf")):
                continue

            for edge in graph.get(node_id, []):
                if accessibility_required and not edge.accessible:
                    continue

                edge_cost = self._edge_cost(edge, preference)
                next_cost = cost + edge_cost

                if next_cost < best.get(edge.to_id, float("inf")):
                    best[edge.to_id] = next_cost
                    sequence += 1

                    heapq.heappush(
                        queue,
                        (
                            next_cost,
                            sequence,
                            edge.to_id,
                            [*path, edge],
                        ),
                    )

        return []

    def recommend(
        self,
        payload: RouteRecommendationRequest,
    ) -> RouteRecommendationResponse:
        nodes = self._available_nodes()

        if payload.origin_id not in nodes:
            raise RouteUnavailableError(
                f"Unknown route origin '{payload.origin_id}'."
            )

        if payload.destination_id not in nodes:
            raise RouteUnavailableError(
                f"Unknown route destination '{payload.destination_id}'."
            )

        accessibility_required = (
            payload.accessibility_required
            or payload.preference == "accessibility"
        )

        preferences = [payload.preference]

        for candidate in ("least_crowded", "fastest", "accessibility"):
            if candidate not in preferences:
                preferences.append(candidate)

        routes: list[RecommendedRoute] = []
        seen_paths: set[tuple[str, ...]] = set()

        for preference in preferences:
            if len(routes) >= payload.max_alternatives:
                break

            path = self._find_path(
                payload.origin_id,
                payload.destination_id,
                preference,
                accessibility_required,
            )

            if not path:
                continue

            if accessibility_required and not all(
                edge.accessible for edge in path
            ):
                continue

            waypoints = tuple(
                [payload.origin_id, *[edge.to_id for edge in path]]
            )

            if waypoints in seen_paths:
                continue

            seen_paths.add(waypoints)

            total_distance = sum(
                edge.distance_meters for edge in path
            )

            total_duration = round(
                sum(edge.duration_minutes for edge in path),
                1,
            )

            exposure = round(
                sum(self._exposure(edge) for edge in path) / len(path),
                2,
            )

            routes.append(
                RecommendedRoute(
                    route_id=f"sim-route-{len(routes) + 1}",
                    preference=preference,
                    waypoints=list(waypoints),
                    steps=[
                        RouteStep(
                            from_id=edge.from_id,
                            to_id=edge.to_id,
                            instruction=edge.instruction,
                            distance_meters=edge.distance_meters,
                            duration_minutes=edge.duration_minutes,
                            accessible=edge.accessible,
                        )
                        for edge in path
                    ],
                    total_distance_meters=total_distance,
                    estimated_duration_minutes=total_duration,
                    crowd_exposure_pct=exposure,
                    accessibility_compliant=all(
                        edge.accessible for edge in path
                    ),
                    rationale=(
                        "Simulated step-free route selected."
                        if accessibility_required
                        else (
                            f"Simulated "
                            f"{preference.replace('_', ' ')} route selected."
                        )
                    ),
                )
            )

        if accessibility_required:
            routes = [
                route for route in routes
                if route.accessibility_compliant
            ]

        if not routes:
            descriptor = "accessible " if accessibility_required else ""

            raise RouteUnavailableError(
                f"No {descriptor}simulated route is available "
                "between the selected locations."
            )

        return RouteRecommendationResponse(
            origin_id=payload.origin_id,
            destination_id=payload.destination_id,
            routes=routes,
        )
