"""Start the judge service: `python -m judge`."""

from __future__ import annotations

import logging
import os
import sys

import uvicorn

from judge.app import create_app
from judge.config import ConfigError, Settings


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    try:
        settings = Settings.from_env(os.environ)
    except ConfigError as exc:
        print(f"judge: refusing to start: {exc}", file=sys.stderr)
        sys.exit(2)
    if settings.sandbox == "local-unsafe":
        logging.getLogger("judge").warning(
            "!!! JUDGE_SANDBOX=local-unsafe: submissions run as plain subprocesses with NO isolation "
            "(full filesystem, network and process access as this user). Development only; never expose "
            "this service to untrusted users. !!!")
    if settings.using_dev_secret:
        logging.getLogger("judge").warning(
            "!!! JUDGE_SECRET is not set: using the public development default. "
            "Never run like this outside a local machine (set JUDGE_ENV=production in deployments). !!!")
    uvicorn.run(create_app(settings), host=settings.host, port=settings.port, log_level="info")


if __name__ == "__main__":
    main()
