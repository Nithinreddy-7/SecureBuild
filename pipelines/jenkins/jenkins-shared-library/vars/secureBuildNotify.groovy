def call(Map config) {
    def stage = config.stage
    def status = config.status
    
    echo "Sending webhook notification for ${stage} - ${status}"
    sh """
        curl -X POST \${SECUREBUILD_API_URL}/api/v1/webhooks/notify \
        -H "Authorization: Bearer \${SECUREBUILD_API_KEY}" \
        -H "Content-Type: application/json" \
        -d '{"build_id": "\${env.BUILD_ID}", "stage": "\${stage}", "status": "\${status}"}'
    """
}\n