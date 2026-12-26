ARG BASE_IMAGE=sbx/hermes-agent:latest

FROM ${BASE_IMAGE} AS runner
USER root
ENTRYPOINT []
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

RUN getent group nodejs >/dev/null || groupadd --system nodejs \
  && id -u nextjs >/dev/null 2>&1 || useradd --system --gid nodejs nextjs

COPY public ./public
COPY --chown=nextjs:nodejs .next/standalone ./
COPY --chown=nextjs:nodejs .next/static ./.next/static

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]
