import logging
from sqlalchemy.ext.asyncio import AsyncSession
from models.scan import ScanResult
from scanners.dependency_scanner import DependencyScanner
from scanners.container_scanner import ContainerScanner

logger = logging.getLogger(__name__)

class ScannerService:
    @staticmethod
    async def run_full_scan(db: AsyncSession, app_id: str) -> list[ScanResult]:
        logger.info(f"Running full scan for app {app_id}")
        
        # Simulate running different scans
        dep_scanner = DependencyScanner()
        dep_result = await dep_scanner.scan(app_id)
        
        cont_scanner = ContainerScanner()
        cont_result = await cont_scanner.scan(app_id)
        
        scan_results = [
            ScanResult(application_id=app_id, scan_type="dependency", status="completed", findings=dep_result),
            ScanResult(application_id=app_id, scan_type="container", status="completed", findings=cont_result)
        ]
        
        db.add_all(scan_results)
        await db.commit()
        return scan_results
    
    @staticmethod
    async def run_scan(db: AsyncSession, app_id: str, scan_type: str) -> ScanResult:
        logger.info(f"Running {scan_type} scan for app {app_id}")
        scan = ScanResult(application_id=app_id, scan_type=scan_type, status="completed", findings=[])
        db.add(scan)
        await db.commit()
        await db.refresh(scan)
        return scan
