# The protocol droid's measures: metres at its true size, in the game's axes (+y up, its front
# toward +z, its own left toward +x), standing straight with its soles on y = 0, its arms hanging
# straight down at its sides and its hands open. Taken off the film's frames of the 3PO unit and
# the studio's rear photograph (refs/droids/protocol/board.md), at 1.75 m overall. Every part
# builds to these, so the parts meet; the page reads the pivots from the model itself
# (world/droids/model.js).
H = 1.75                                                    # floor to the crown
NECK_Y = 1.47                                               # the head turns and nods about this, on the body's axis
HEAD_W = 0.20                                               # the head across; it is 0.25 deep, its chin at 1.50 and its crown at H
SHOULDER_Y = 1.36                                           # the arms swing about this
SHOULDER_X = 0.225                                          # either side
ELBOW_Y = 1.13                                              # the forearms bend about this (an axle along x)
WRIST_Y = 0.89                                              # the cuff's lower edge; the fingertips reach 0.72
ARM_IN = 0.175                                              # nothing of an arm comes nearer the body's axis than this
TORSO_OUT = 0.172                                           # and nothing of the torso goes further out, bar the shoulder axles
CHEST_DISC_Y = 1.235                                        # the middle of the round disc on the chest (radius 0.08)
WAIST_Y1 = 1.13                                             # the band of exposed wiring, top
WAIST_Y0 = 1.03                                             # and bottom, where the pelvis begins
HIP_Y = 0.88                                                # the legs swing about this (an axle along x)
HIP_X = 0.095                                               # either side
CROTCH_Y = 0.77                                             # the lowest point of the pelvis plate, on the centre line
KNEE_Y = 0.50                                               # the shins bend about this (an axle along x)
ANKLE_Y = 0.10                                              # the foot's joint; the sole is flat on y = 0
THIGH_R = 0.080                                             # the thigh is no thicker than this about its own axis
FOOT_L = 0.27                                               # heel at z = -0.08, toe at z = +0.19
FOOT_W = 0.105

PAINTS = {                                                  # what the previews show; the page paints each by name
    'plate': ((1.0, 0.71, 0.29), 0.24, 1.0),                # the plating: polished gold on the 3PO unit
    'accent': ((0.75, 0.76, 0.78), 0.28, 1.0),              # the odd shin (the droid's right): bare silver
    'joint': ((0.13, 0.13, 0.14), 0.45, 0.8),               # exposed mechanism: pistons, rods, axles, ribbed joints
    'dark': ((0.02, 0.02, 0.025), 0.8, 0.0),                # black: the mouth slot, glove rubber, the wiring's cloth, recesses
    'wire_a': ((0.55, 0.04, 0.03), 0.55, 0.0),              # the midriff's wires, red
    'wire_b': ((0.82, 0.80, 0.74), 0.55, 0.0),              # and pale
    'lamp': ((1.0, 0.95, 0.85), 0.3, 0.0),                  # the lit eyes
}
