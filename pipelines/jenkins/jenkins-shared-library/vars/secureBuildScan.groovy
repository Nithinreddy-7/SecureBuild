def call(Map config) {
    def tool = config.tool
    def reportPath = config.reportPath
    
    echo "Processing report for ${tool} at ${reportPath}..."
    sh """
        curl -X POST \${SECUREBUILD_API_URL}/api/v1/scans/upload \
        -H "Authorization: Bearer \${SECUREBUILD_API_KEY}" \
        -F "tool=\${tool}" \
        -F "build_id=\${env.BUILD_ID}" \
        -F "report=@\${reportPath}"
    """
}\n