import {
  MdDirectionsBike,
  MdDirectionsRun,
  MdDirectionsWalk,
  MdFitnessCenter,
  MdHiking,
  MdPool,
  MdSelfImprovement,
  MdSports,
  MdSportsGymnastics,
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
  workout: MdSportsGymnastics,
  yoga: MdSelfImprovement,
};

export default function SportIcon({ sportKey }) {
  const Icon = ICONS[sportKey] || MdSports;
  return <Icon className="heatmap__sport" aria-hidden="true" />;
}
