import pytest


@pytest.mark.parametrize("host", ["localhost:5173", "127.0.0.1:8000"])
def test_this_computer_is_allowed(client, host):
    assert client.get("/api/health", headers={"host": host}).status_code == 200


@pytest.mark.parametrize(
    "host", ["evil.example", "localhost.evil.example", "192.168.1.20:8000"]
)
def test_other_host_names_are_refused(client, host):
    assert client.get("/api/health", headers={"host": host}).status_code == 400


def test_other_websites_get_no_permission_to_read(client):
    response = client.get("/api/health", headers={"origin": "https://evil.example"})
    assert "access-control-allow-origin" not in response.headers
