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
import checkCar from './checkCar';
import myCar from './myCar';
import checkAd from './checkAd';
import seatCheck from './seatCheck';
import complaintKm from './complaintKm';
import classes from './classes';
import values from './values';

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
  ...checkCar,
  ...myCar,
  ...checkAd,
  ...seatCheck,
  ...complaintKm,
  ...classes,
  ...values,
};

export default fr;
