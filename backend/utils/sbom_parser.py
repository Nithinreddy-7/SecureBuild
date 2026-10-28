import json

def parse_cyclonedx(content: str) -> dict:
    try:
        return json.loads(content)
    except Exception:
        return {}
