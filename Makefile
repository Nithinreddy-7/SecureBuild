.PHONY: setup dev build test scan sbom seed clean docker-up docker-down

setup:
	echo "Setting up..."

dev:
	echo "Running dev servers..."

build:
	echo "Building..."

test:
	echo "Testing..."

scan:
	echo "Scanning..."

sbom:
	echo "Generating SBOM..."

seed:
	echo "Seeding DB..."

clean:
	echo "Cleaning..."

docker-up:
	docker-compose up -d

docker-down:
	docker-compose down\n