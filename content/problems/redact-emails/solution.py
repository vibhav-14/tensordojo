import re


def redact_emails(
    text: str,
) -> dict[str, str | int]:
    """Mask matching email and phone tokens and count each kind."""
    email = re.compile(r"[A-Za-z0-9_+-]+@[A-Za-z0-9]+\.[A-Za-z]{2,6}")
    phone = re.compile(r"[0-9]{3}-[0-9]{3}-[0-9]{4}")
    emails = phones = 0

    def mask(match):
        nonlocal emails, phones
        token = match.group()
        if email.fullmatch(token):
            emails += 1
            return "[EMAIL]"
        if phone.fullmatch(token):
            phones += 1
            return "[PHONE]"
        return token

    masked = re.sub(r"[^ \t\r\n,;:()!]+", mask, text)
    return {"text": masked, "emails": emails, "phones": phones}
