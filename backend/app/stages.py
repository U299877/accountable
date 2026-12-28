"""The pipeline's stages, in order, and the facts about each one."""

from enum import StrEnum


class Stage(StrEnum):
    NEW = "new"
    QUALIFIED = "qualified"
    PROPOSAL = "proposal"
    NEGOTIATION = "negotiation"
    WON = "won"
    LOST = "lost"

    @property
    def label(self) -> str:
        return self.value.capitalize()


OPEN_STAGES = (Stage.NEW, Stage.QUALIFIED, Stage.PROPOSAL, Stage.NEGOTIATION)
CLOSED_STAGES = (Stage.WON, Stage.LOST)

USUAL_PROBABILITY = {
    Stage.NEW: 5,
    Stage.QUALIFIED: 15,
    Stage.PROPOSAL: 35,
    Stage.NEGOTIATION: 60,
    Stage.WON: 100,
    Stage.LOST: 0,
}
