from fastapi import APIRouter, Request

router = APIRouter()

@router.post("/jenkins")
async def jenkins_webhook(request: Request):
    payload = await request.json()
    return {"status": "received"}

@router.post("/gitlab")
async def gitlab_webhook(request: Request):
    payload = await request.json()
    return {"status": "received"}

@router.post("/vulnerability-feed")
async def vuln_feed_webhook(request: Request):
    payload = await request.json()
    return {"status": "received"}
