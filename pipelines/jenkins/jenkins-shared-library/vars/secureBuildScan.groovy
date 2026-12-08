def call(Map config) {
    def tool = config.tool ?: ''
    def reportPath = config.reportPath ?: ''

    echo "Processing report for ${tool} at ${reportPath}..."
    withEnv(["SB_TOOL=${tool}", "SB_REPORT_PATH=${reportPath}"]) {
        sh '''
            curl -fsS -X POST "${SECUREBUILD_API_URL}/api/v1/scans/upload" \
              -H "Authorization: Bearer ${SECUREBUILD_API_KEY}" \
              -F "tool=${SB_TOOL}" \
              -F "build_id=${BUILD_ID}" \
              -F "report=@${SB_REPORT_PATH}"
        '''
    }
}\n