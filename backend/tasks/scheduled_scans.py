import asyncio
import logging

logger = logging.getLogger(__name__)

async def scheduled_scan_task():
    while True:
        logger.info("Running scheduled scans...")
        await asyncio.sleep(86400) # Check every day
