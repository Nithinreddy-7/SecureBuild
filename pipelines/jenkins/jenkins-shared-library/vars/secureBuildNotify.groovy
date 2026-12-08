def call(Map config) {
    def stage = config.stage ?: ''
    def status = config.status ?: ''

    echo "Sending webhook notification for ${stage} - ${status}"
    withEnv(["SB_STAGE=${stage}", "SB_STATUS=${status}"]) {
        sh '''
            payload=$(python3 -c 'import json, os; print(json.dumps({"build_id": os.environ.get("BUILD_ID", ""), "stage": os.environ.get("SB_STAGE", ""), "status": os.environ.get("SB_STATUS", "")}))')
            curl -fsS -X POST "${SECUREBUILD_API_URL}/api/v1/webhooks/notify" \
              -H "Authorization: Bearer ${SECUREBUILD_API_KEY}" \
              -H "Content-Type: application/json" \
              -d "$payload"
        '''
    }
}\n