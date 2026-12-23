# acidtide
ocean acidification simulation built with p5.js that visualizes how the ocean's surface pH and wave behavior may change over time under different CO₂ emission scenarios

## how it works

* mve the slider to select a year between 1950 and 2100.
* choose a CO₂ emission scenario
* simulated surface pH for the current year and scenario.
* sine waves represent the ocean surface (wave height, speed, and color change depending on the ocean pH)

### preview
![screenshot](images/image.png)

### other notes
* Built with [p5.js](https://p5js.org/) for canvas drawing and animation.
* pH is calculated from CO₂ using a simple exponential growth model and converted to a constrained pH value.