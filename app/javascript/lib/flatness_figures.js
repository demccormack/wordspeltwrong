// Plot configuration for the flatness curves on the Science of Flatness page.
// Pixel positions of the axes and annotations live in the view; the curves
// themselves are plotted from the flatness function by the generator script.
export const FIGURES = {
  approach: {
    countStart: 0,
    countEnd: 400,
    step: 2,
    axisX: 70,
    xStart: 70,
    xEnd: 570,
    yAtLimit: 30,
    pixelsPerMilliPancake: 0.5,
  },
  bothDomains: {
    countStart: -200,
    countEnd: 300,
    step: 2,
    axisX: 70,
    xStart: 95,
    xEnd: 570,
    yAtLimit: 30,
    pixelsPerMilliPancake: 0.085,
  },
};

export const figureY = (flatness, limit, figure, value) =>
  figure.yAtLimit + (limit - value) * figure.pixelsPerMilliPancake;

export function figurePoints(flatness, limit, figure) {
  const points = [];
  for (
    let count = figure.countStart;
    count <= figure.countEnd;
    count += figure.step
  ) {
    const x =
      figure.xStart +
      ((count - figure.countStart) / (figure.countEnd - figure.countStart)) *
        (figure.xEnd - figure.xStart);
    const y =
      figure.yAtLimit +
      (limit - flatness(count)) * figure.pixelsPerMilliPancake;
    points.push([x, y]);
  }
  return points;
}
