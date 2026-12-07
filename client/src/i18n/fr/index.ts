import account from './account';
import car from './car';
import common from './common';
import install from './install';
import legal from './legal';
import pages from './pages';
import parts from './parts';
import search from './search';
import tools from './tools';
import vehicles from './vehicles';
import years from './years';
import bestUsed from './bestUsed';
import report from './report';
import rental from './rental';
import windowCard from './windowCard';
import myCar from './myCar';
import checkAd from './checkAd';
import seatCheck from './seatCheck';
import complaintKm from './complaintKm';

/** Every French entry, one file per part of the site so each can be worked on alone. */
const fr: Record<string, string> = {
  ...common,
  ...search,
  ...car,
  ...tools,
  ...account,
  ...pages,
  ...legal,
  ...vehicles,
  ...parts,
  ...install,
  ...years,
  ...bestUsed,
  ...report,
  ...rental,
  ...windowCard,
  ...myCar,
  ...checkAd,
  ...seatCheck,
  ...complaintKm,
};

export default fr;
