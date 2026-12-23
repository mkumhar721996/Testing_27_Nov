def test_me_accepts_provider_and_operations_roles(client, make_token):
    for role in ("provider", "operations"):
        r = client.get("/me", headers={"Authorization": f"Bearer {make_token(role=role)}"})
        assert r.status_code == 200
        assert r.json()["role"] == role


def test_make_token_takes_a_sub(client, make_token):
    token = make_token(role="provider", sub="auth0|p9")
    r = client.get("/me", headers={"Authorization": f"Bearer {token}"})
    assert r.json()["sub"] == "auth0|p9"
