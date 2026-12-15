# Tiny Whoop frame gates

Catalog → Tiny Whoop contains three editable practice frames: a 50 × 50 cm square, a 50 cm hoop and a regular hexagon with a 60 cm clear flat-to-flat opening. These are TrackDraw practice defaults, not certified product specifications. Rectangular openings have independent width and height; hoops and hexagons use one size so they stay circular or regular after resizing.

Opening dimensions exclude the border. The hexagon has horizontal top and bottom flats; its inner point-to-point width is `2 × flat-to-flat / √3`. Frame thickness expands outward from the opening, including the bottom border. Floor to opening measures from the floor to the bottom of the clear opening and cannot be less than the frame thickness. The default 3 cm border sits on the floor with a 3 cm floor-to-opening height.

Rotation, colour, thickness and elevation are editable on desktop and mobile. Edits to placed frames do not change the catalog preset. The Race Pack lists each frame's current free opening, border thickness and floor-to-opening height; hexagons explicitly use flat-to-flat dimensions.

Saved version 2 designs add optional `frameProfile` (`rectangle`, `hoop`, `hexagon`) and `elevation` fields to gates. Existing generic, MultiGP and RaceGOW gates omit the profile and retain their geometry and measurement conventions. JSON, autosave and shared designs retain the fields. Portable snapshots require `shape:gate:closed-frame`; older standalone viewers reject this requirement instead of showing an incorrect rectangular gate.

The pure geometry lives in `@trackdraw/schema/geometry/frame-gate`. Studio, flythrough export and the standalone viewer use its contours, and the item registry targets the centre of the clear opening for generated routes. Simulator-specific mappings remain outside this feature.
