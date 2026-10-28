import asyncio
import logging
from services.vulnerability_service import VulnerabilityService

logger = logging.getLogger(__name__)

async def continuous_monitor_task():
    while True:
        logger.info("Running continuous vulnerability monitoring...")
        await VulnerabilityService.monitor_new_vulnerabilities()
        await asyncio.sleep(3600) # Check every hour
