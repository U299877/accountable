def test_health_reaches_the_test_database(client, test_database):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert test_database.exists()
