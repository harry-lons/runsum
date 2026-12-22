import {
  MdDirectionsBike,
  MdDirectionsRun,
  MdDirectionsWalk,
  MdFitnessCenter,
  MdHiking,
  MdPool,
  MdSelfImprovement,
  MdSports,
  MdSportsVolleyball,
} from 'react-icons/md';

const ICONS = {
  run: MdDirectionsRun,
  ride: MdDirectionsBike,
  lift: MdFitnessCenter,
  swim: MdPool,
  walk: MdDirectionsWalk,
  hike: MdHiking,
  volleyball: MdSportsVolleyball,
  workout: MdFitnessCenter,
  yoga: MdSelfImprovement,
};

export default function SportIcon({ sportKey, label }) {
  const Icon = ICONS[sportKey] || MdSports;
  return <Icon className="heatmap__sport" aria-hidden="true" title={label} />;
}
