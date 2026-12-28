# acidtide
ocean acidification simulation built with p5.js that visualizes how the ocean's surface pH and wave behavior may change over time under different CO₂ emission scenarios

## how it works

* move the year slider and switch CO₂ emission scenarios; the ocean pH, CO₂, hydrogen-ion readings, and water visualization respond immediately.
* compare the live values to the 2026 reference and follow the chemistry chain to see how added CO₂ relates to lower pH.
* press learn more to learn more about chemistry behind it and for explanations of its impact

### preview
main screen:
![main screen preview](images/mainscreen.png)

learn screen:
![learn screen preview](images/learnscreen.png)

### other notes
* built with [p5.js](https://p5js.org/) for canvas drawing and animation.
* pH is calculated from CO₂ using a simple exponential growth model and converted to a constrained pH value.