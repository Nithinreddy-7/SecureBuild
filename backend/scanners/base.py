from abc import ABC, abstractmethod

class BaseScanner(ABC):
    @abstractmethod
    async def scan(self, target: str) -> list:
        pass
