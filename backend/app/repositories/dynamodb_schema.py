
"""Local DynamoDB table schema for FestiSense."""

TABLE_NAME = "FestiSenseData"

REGION_NAME = "ap-southeast-2"

TABLE_SCHEMA = {
    "TableName": TABLE_NAME,

    "AttributeDefinitions": [
        {
            "AttributeName": "PK",
            "AttributeType": "S",
        },
        {
            "AttributeName": "SK",
            "AttributeType": "S",
        },
        {
            "AttributeName": "GSI1PK",
            "AttributeType": "S",
        },
        {
            "AttributeName": "GSI1SK",
            "AttributeType": "S",
        },
    ],

    "KeySchema": [
        {
            "AttributeName": "PK",
            "KeyType": "HASH",
        },
        {
            "AttributeName": "SK",
            "KeyType": "RANGE",
        },
    ],

    "GlobalSecondaryIndexes": [
        {
            "IndexName": "GSI1",
            "KeySchema": [
                {
                    "AttributeName": "GSI1PK",
                    "KeyType": "HASH",
                },
                {
                    "AttributeName": "GSI1SK",
                    "KeyType": "RANGE",
                },
            ],
            "Projection": {
                "ProjectionType": "ALL",
            },
        },
    ],

    "BillingMode": "PAY_PER_REQUEST",
}


def validate_schema() -> bool:
    """Validate the table definition locally without AWS access."""

    assert TABLE_SCHEMA["TableName"] == TABLE_NAME

    attributes = {
        item["AttributeName"]: item["AttributeType"]
        for item in TABLE_SCHEMA["AttributeDefinitions"]
    }

    assert attributes == {
        "PK": "S",
        "SK": "S",
        "GSI1PK": "S",
        "GSI1SK": "S",
    }

    primary_keys = {
        item["AttributeName"]: item["KeyType"]
        for item in TABLE_SCHEMA["KeySchema"]
    }

    assert primary_keys == {
        "PK": "HASH",
        "SK": "RANGE",
    }

    indexes = TABLE_SCHEMA["GlobalSecondaryIndexes"]

    assert len(indexes) == 1

    gsi = indexes[0]

    assert gsi["IndexName"] == "GSI1"

    gsi_keys = {
        item["AttributeName"]: item["KeyType"]
        for item in gsi["KeySchema"]
    }

    assert gsi_keys == {
        "GSI1PK": "HASH",
        "GSI1SK": "RANGE",
    }

    assert gsi["Projection"]["ProjectionType"] == "ALL"

    assert TABLE_SCHEMA["BillingMode"] == "PAY_PER_REQUEST"

    return True
