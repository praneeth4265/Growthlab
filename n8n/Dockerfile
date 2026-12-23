# n8n with this project's workflows. Deployed from this folder: `railway up` (see README.md).
FROM docker.n8n.io/n8nio/n8n:2.50.18
USER root
COPY credentials.mjs start.sh /opt/alr/
COPY workflows /opt/alr/workflows
# Code nodes sign webhooks with crypto and read ALR_* settings. Run logs hold contact
# emails, so they are deleted after three days.
ENV N8N_USER_FOLDER=/home/node \
    N8N_PORT=5678 \
    N8N_PROXY_HOPS=1 \
    NODE_OPTIONS=--max-old-space-size=512 \
    NODE_FUNCTION_ALLOW_BUILTIN=crypto \
    N8N_BLOCK_ENV_ACCESS_IN_NODE=false \
    N8N_DIAGNOSTICS_ENABLED=false \
    EXECUTIONS_DATA_PRUNE=true \
    EXECUTIONS_DATA_MAX_AGE=72 \
    GENERIC_TIMEZONE=Asia/Kolkata
ENTRYPOINT ["sh", "/opt/alr/start.sh"]
