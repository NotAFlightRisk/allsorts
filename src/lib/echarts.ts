import {
  BarChart,
  HeatmapChart,
  LineChart,
  MapChart,
  PieChart,
  SankeyChart,
  ScatterChart
} from 'echarts/charts';
import { GridComponent, TooltipComponent, VisualMapComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { codes } from './countries.js';

echarts.use([
  BarChart,
  HeatmapChart,
  LineChart,
  MapChart,
  PieChart,
  SankeyChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer
]);

type Ring = [number, number][];
type Geometry =
  { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] };

let world: Promise<void> | undefined;

// rings over the date line would smear a stripe right across the map
const flatten = (ring: Ring): Ring =>
  ring.some(([lon]) => lon > 160) && ring.some(([lon]) => lon < -160)
    ? ring.map(([lon, lat]) => [lon < 0 ? 180 : lon, lat])
    : ring;

const tidy = (geometry: Geometry): Geometry =>
  geometry.type === 'Polygon'
    ? { ...geometry, coordinates: geometry.coordinates.map(flatten) }
    : { ...geometry, coordinates: geometry.coordinates.map((polygon) => polygon.map(flatten)) };

export function loadWorld() {
  world ??= Promise.all([
    import('world-atlas/countries-110m.json'),
    import('topojson-client')
  ]).then(([{ default: topology }, { feature }]) => {
    const shapes = feature(topology as never, topology.objects.countries as never) as unknown as {
      features: { id?: string; geometry: Geometry; properties: Record<string, string> }[];
    };
    shapes.features = shapes.features
      .filter((shape) => shape.id && codes[shape.id])
      .map((shape) => ({
        ...shape,
        geometry: tidy(shape.geometry),
        properties: { name: codes[shape.id!] }
      }));
    echarts.registerMap('world', shapes as never);
  });
  return world;
}

export { echarts };
