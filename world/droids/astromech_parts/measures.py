# The astromech's measures: metres at its true size, in the game's axes (+y up, its front toward
# +z, its own left toward +x), standing upright with its soles on y = 0. Taken off the film's
# front view of the R2 unit (refs/droids/astromech/anh-001848.jpg) and the elevation drawing
# beside it, at 1.09 m overall and 18.25 in across the drum. Every part builds to these, so the
# parts meet; the page reads the pivots from the model itself (world/droids/model.js).
import math

H = 1.09                                                    # floor to the dome's crown
R = 0.232                                                   # the drum's radius, and the dome's at its ring
SKIRT_Y0 = 0.223                                            # the bottom of the skirt under the drum
SKIRT_R0 = 0.168                                            # the skirt's radius down there
DRUM_Y0 = 0.285                                             # where the skirt meets the drum
DRUM_Y1 = 0.790                                             # the top of the body; the dome turns on it
DOME_BAND_Y1 = 0.864                                        # the top of the dome's upright band, the hemisphere's centre
DOME_R = 0.226                                              # the hemisphere over it (crown at 1.09)
SHOULDER_Y = 0.675                                          # the axis the body and the outer legs turn about
LEG_X = 0.277                                               # the middle of an outer leg's slab, either side
LEG_T = 0.080                                               # the slab's thickness; its inner face is 5 mm off the drum
ANKLE_Y = 0.120                                             # an outer foot turns about this, under the leg
FOOT_L = 0.31                                               # a foot's sole, front to back
FOOT_W = 0.165                                              # and across
FOOT_H = 0.16                                               # floor to the top of the foot's shell
CENTRE_ANKLE_Y = 0.120                                      # the centre foot's ankle, on the body's axis
CENTRE_NECK_Y1 = 0.330                                      # the centre leg's neck runs up inside the body this far
LEAN = math.radians(18)                                     # rolling on three legs: the body back, the outer legs trailing

PAINTS = {                                                  # what the previews show; the page paints each by name
    'hull': ((0.80, 0.81, 0.80), 0.45, 0.0),                # the painted shell: body, legs, feet
    'accent': ((0.03, 0.07, 0.42), 0.35, 0.0),              # the coloured panels
    'dome': ((0.72, 0.73, 0.75), 0.32, 1.0),                # the dome's bare brushed metal
    'metal': ((0.60, 0.61, 0.63), 0.38, 1.0),               # bare metal trim: rings, vents, hubs, pistons
    'dark': ((0.02, 0.02, 0.025), 0.7, 0.0),                # recesses, grilles, rubber, panel lines
    'lens': ((0.005, 0.005, 0.008), 0.05, 0.0),             # black glass: the eye, the projector lenses
    'lamp': ((0.9, 0.95, 1.0), 0.3, 0.0),                   # lit indicators, cold white (never a state colour)
    'hose': ((0.75, 0.42, 0.08), 0.6, 0.0),                 # the hose loops over the ankles
}
