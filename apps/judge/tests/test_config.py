import pytest

from judge.config import DEV_DEFAULT_SECRET, ConfigError, Settings


def test_production_refuses_to_start_without_a_secret():
    # Catches: a deployed judge accepting the public default secret.
    with pytest.raises(ConfigError, match="JUDGE_SECRET"):
        Settings.from_env({})


@pytest.mark.parametrize("secret", ["short", DEV_DEFAULT_SECRET])
def test_production_rejects_weak_or_default_secrets(secret):
    # Catches: production running with a guessable secret.
    with pytest.raises(ConfigError):
        Settings.from_env({"JUDGE_ENV": "production", "JUDGE_SECRET": secret})


def test_development_falls_back_to_the_default_secret_and_flags_it():
    # Catches: local dev needing setup, or the fallback going unflagged (no warning).
    settings = Settings.from_env({"JUDGE_ENV": "development"})
    assert settings.secret == DEV_DEFAULT_SECRET
    assert settings.using_dev_secret


def test_defaults_bind_loopback_on_4100():
    # Catches: the service listening on all interfaces by default.
    settings = Settings.from_env({"JUDGE_SECRET": "s" * 32})
    assert (settings.host, settings.port, settings.max_time_ms, settings.max_memory_mb,
            settings.max_concurrent, settings.max_queue, settings.docker_runtime) == (
        "127.0.0.1", 4100, 30_000, 512, 4, 16, None)


def test_env_overrides_are_read():
    # Catches: an operator setting (e.g. gVisor runtime) silently ignored.
    settings = Settings.from_env({"JUDGE_SECRET": "s" * 32, "JUDGE_MAX_TIME_MS": "5000",
                                  "JUDGE_DOCKER_RUNTIME": "runsc", "JUDGE_MAX_QUEUE": "0"})
    assert (settings.max_time_ms, settings.docker_runtime, settings.max_queue) == (5000, "runsc", 0)


@pytest.mark.parametrize(("name", "value"), [("JUDGE_PORT", "abc"), ("JUDGE_MAX_CONCURRENT", "0"),
                                             ("JUDGE_ENV", "staging"), ("JUDGE_SANDBOX", "gvisor")])
def test_invalid_values_stop_startup(name, value):
    # Catches: a typo in config producing a running but misconfigured service.
    with pytest.raises(ConfigError):
        Settings.from_env({"JUDGE_SECRET": "s" * 32, name: value})


def test_local_unsafe_sandbox_needs_explicit_opt_in():
    # Catches: a typo or copied env file silently running submissions unisolated.
    with pytest.raises(ConfigError, match="JUDGE_ALLOW_UNSAFE_LOCAL"):
        Settings.from_env({"JUDGE_ENV": "development", "JUDGE_SANDBOX": "local-unsafe"})
    with pytest.raises(ConfigError):
        Settings.from_env({"JUDGE_ENV": "development", "JUDGE_SANDBOX": "local-unsafe",
                           "JUDGE_ALLOW_UNSAFE_LOCAL": "true"})
    settings = Settings.from_env({"JUDGE_ENV": "development", "JUDGE_SANDBOX": "local-unsafe",
                                  "JUDGE_ALLOW_UNSAFE_LOCAL": "1"})
    assert settings.sandbox == "local-unsafe"


def test_sandbox_defaults_to_docker():
    # Catches: production losing isolation because the default backend changed.
    assert Settings.from_env({"JUDGE_SECRET": "s" * 32}).sandbox == "docker"


@pytest.mark.parametrize("secret", ["", "short"])
def test_settings_refuse_weak_secrets_however_constructed(secret):
    # Catches: an empty secret (hmac compare of b"" with b"" succeeds) disabling auth
    # when Settings is built directly instead of through from_env.
    with pytest.raises(ConfigError):
        Settings(environment="development", secret=secret)


def test_local_unsafe_is_refused_outside_development():
    # Catches: a production deployment running submissions with no isolation.
    with pytest.raises(ConfigError, match="development"):
        Settings.from_env({"JUDGE_ENV": "production", "JUDGE_SECRET": "s" * 32,
                           "JUDGE_SANDBOX": "local-unsafe", "JUDGE_ALLOW_UNSAFE_LOCAL": "1"})
    with pytest.raises(ConfigError):
        Settings(environment="production", secret="s" * 32, sandbox="local-unsafe")


@pytest.mark.parametrize(
    "changes",
    [
        {"secret": DEV_DEFAULT_SECRET},  # the public dev secret on a reachable interface
        {"secret": "s" * 32, "sandbox": "local-unsafe"},  # unisolated runs on a reachable interface
    ],
)
@pytest.mark.parametrize("host", ["0.0.0.0", "192.168.1.5", "::"])
def test_non_loopback_bind_is_refused_with_dev_secret_or_unsafe_sandbox(changes, host):
    # Catches: anyone on the network running code with a secret printed in the README.
    with pytest.raises(ConfigError, match="loopback"):
        Settings(environment="development", host=host, **changes)


@pytest.mark.parametrize("host", ["127.0.0.1", "localhost", "::1", "127.0.0.2"])
def test_loopback_bind_is_allowed_for_development(host):
    Settings(environment="development", host=host, secret=DEV_DEFAULT_SECRET, sandbox="local-unsafe")


def test_production_may_bind_any_interface():
    # Catches: the loopback rule blocking a real deployment behind a private network.
    assert Settings(secret="s" * 32, host="0.0.0.0").host == "0.0.0.0"


def test_allowed_hosts_default_to_loopback_names_and_are_configurable():
    # Catches: DNS rebinding (a web page whose name resolves to 127.0.0.1) reaching the judge.
    assert Settings.from_env({"JUDGE_SECRET": "s" * 32}).allowed_hosts == ("localhost", "127.0.0.1", "[::1]")
    settings = Settings.from_env({"JUDGE_SECRET": "s" * 32, "JUDGE_ALLOWED_HOSTS": "judge, ::1 ,10.0.0.7"})
    assert settings.allowed_hosts == ("judge", "[::1]", "10.0.0.7")


@pytest.mark.parametrize("instance_id", ["", "UPPER", "has-dash", "x" * 33, "a b"])
def test_instance_id_must_be_a_safe_name_fragment(instance_id):
    # Catches: an instance id that breaks container names or widens the sweep's name filter.
    with pytest.raises(ConfigError):
        Settings(secret="s" * 32, instance_id=instance_id)


def test_instance_id_is_read_from_the_environment():
    assert Settings.from_env({"JUDGE_SECRET": "s" * 32, "JUDGE_INSTANCE_ID": "judge1"}).instance_id == "judge1"
