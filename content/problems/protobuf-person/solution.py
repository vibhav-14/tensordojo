def read_varint(data: bytes, position: int) -> tuple[int, int]:
    """Return the integer that starts at position, and the position after it."""
    value = shift = 0
    while True:
        byte = data[position]
        position += 1
        value |= (byte & 0x7F) << shift
        shift += 7
        if byte < 0x80:
            return value, position


def read_fields(data: bytes) -> list[tuple]:
    """Split a message into (field number, value) pairs."""
    fields, position = [], 0
    while position < len(data):
        tag, position = read_varint(data, position)
        wire_type = tag & 7
        if wire_type == 0:
            value, position = read_varint(data, position)
        else:
            if wire_type == 2:
                size, position = read_varint(data, position)
            else:
                size = 8 if wire_type == 1 else 4
            value = data[position : position + size]
            position += size
        fields.append((tag >> 3, value))
    return fields


def protobuf_person(message: str) -> dict:
    """Decode a Person message given as hexadecimal text."""
    person = {"name": "", "id": 0, "phones": []}
    for number, value in read_fields(bytes.fromhex(message)):
        if number == 1:
            person["name"] = value.decode()
        elif number == 2:
            person["id"] = value
        elif number == 3:
            phone = {"number": "", "type": ""}
            for inner_number, inner_value in read_fields(value):
                if inner_number == 1:
                    phone["number"] = inner_value.decode()
                elif inner_number == 2:
                    phone["type"] = inner_value.decode()
            person["phones"].append(phone)
    return person
