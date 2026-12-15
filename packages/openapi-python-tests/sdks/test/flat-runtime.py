import json
import sys

import httpx


def main() -> None:
    sys.path.insert(0, sys.argv[1])
    from flat_runtime.pydantic_gen import CreatePet
    from flat_runtime.sdk_gen import Sdk

    seen = []

    def handle(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content) if request.content else None
        seen.append((request.method, request.url.raw_path.decode(), body))
        return httpx.Response(204)

    with httpx.Client(
        base_url="https://example.test",
        transport=httpx.MockTransport(handle),
    ) as client:
        sdk = Sdk(client=client)
        assert sdk.get_pet(pet_id="a/b", include_owner=True, fields=["name", "age"]).status_code == 204
        assert sdk.create_pet(create_pet=CreatePet(name="Rex")).status_code == 204
        assert sdk.create_note(title="Rex", body="Likes walks").status_code == 204
        assert sdk.create_adoption(pet=CreatePet(name="Rex"), note="Soon").status_code == 204

    assert seen == [
        ("GET", "/pets/a%2Fb?include_owner=true&fields=name&fields=age", None),
        ("POST", "/pets", {"name": "Rex"}),
        ("POST", "/notes", {"title": "Rex", "body": "Likes walks"}),
        ("POST", "/adoptions", {"pet": {"name": "Rex"}, "note": "Soon"}),
    ], seen


if __name__ == "__main__":
    main()
