
from app.repositories.dynamodb_schema import (
    TABLE_NAME,
    TABLE_SCHEMA,
    REGION_NAME,
    validate_schema,
)

def test_dynamodb_schema_is_valid():
    assert validate_schema() is True

def test_table_name():
    assert TABLE_NAME == "FestiSenseData"

def test_region():
    assert REGION_NAME == "ap-southeast-2"

def test_primary_key_definition():
    keys = {
        item["AttributeName"]: item["KeyType"]
        for item in TABLE_SCHEMA["KeySchema"]
    }

    assert keys == {
        "PK": "HASH",
        "SK": "RANGE",
    }

def test_gsi_definition():
    gsi = TABLE_SCHEMA["GlobalSecondaryIndexes"][0]

    assert gsi["IndexName"] == "GSI1"
    assert gsi["Projection"]["ProjectionType"] == "ALL"

def test_on_demand_billing():
    assert TABLE_SCHEMA["BillingMode"] == "PAY_PER_REQUEST"