"""Problems the rules can find, each with a message for the person using the app."""


class RecordNotFound(Exception):
    """The record doesn't exist."""


class Conflict(Exception):
    """The request clashes with the data as it is now."""


class InvalidInput(Exception):
    """Something typed can't be accepted. `field` is the one it's about."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
