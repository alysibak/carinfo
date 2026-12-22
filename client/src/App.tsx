import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import Layout from './components/Layout';
import ScrollToTop from './components/ScrollToTop';
import { LoadingScreen } from './components/LoadingScreen';
import ErrorBoundary from './components/ErrorBoundary';
import AuthProvider from './components/AuthProvider';
import { useRecordVisit } from './hooks/useRecordVisit';
import { msg } from './i18n';

const Explore = lazy(() => import('./pages/Explore'));
const VehicleGrid = lazy(() => import('./pages/VehicleGrid'));
const CarDetail = lazy(() => import('./pages/CarDetail'));
const CarChecklist = lazy(() => import('./pages/CarChecklist'));
const WindowCard = lazy(() => import('./pages/WindowCard'));
const ModelPage = lazy(() => import('./pages/ModelPage'));
const ModelYearPage = lazy(() => import('./pages/ModelYearPage'));
// Its own chunk like every page: a visit that starts on a car page from a
// search does not download the landing page first. A visit to / asks for it
// as the app starts.
const Landing = lazy(() => import('./pages/Landing'));
const SearchPage = lazy(() => import('./pages/Search'));
const Compare = lazy(() => import('./pages/Compare'));
const Collection = lazy(() => import('./pages/Collection'));
const DreamGarage = lazy(() => import('./pages/DreamGarage'));
const BattleMode = lazy(() => import('./pages/BattleMode'));
const ValueMatrix = lazy(() => import('./pages/ValueMatrix'));
const Browse = lazy(() => import('./pages/Browse'));
const Problems = lazy(() => import('./pages/Problems'));
const Recalls = lazy(() => import('./pages/Recalls'));
const RecallReport = lazy(() => import('./pages/RecallReport'));
const OpenInvestigations = lazy(() => import('./pages/OpenInvestigations'));
const YearsToAvoid = lazy(() => import('./pages/YearsToAvoid'));
const ModelYearsToAvoid = lazy(() => import('./pages/ModelYearsToAvoid'));
const BestUsed = lazy(() => import('./pages/BestUsed'));
const Find = lazy(() => import('./pages/Find'));
const MakesIndex = lazy(() => import('./pages/MakesIndex'));
const MakePage = lazy(() => import('./pages/MakePage'));
const SharedGarage = lazy(() => import('./pages/SharedGarage'));
const VinDecoder = lazy(() => import('./pages/VinDecoder'));
const RentalCheck = lazy(() => import('./pages/RentalCheck'));
const CheckAd = lazy(() => import('./pages/CheckAd'));
const SeatCheck = lazy(() => import('./pages/SeatCheck'));
const Methodology = lazy(() => import('./pages/Methodology'));
const InstallApp = lazy(() => import('./pages/InstallApp'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Terms = lazy(() => import('./pages/Terms'));
const Unsubscribe = lazy(() => import('./pages/Unsubscribe'));
const Account = lazy(() => import('./pages/Account'));
const SignIn = lazy(() => import('./pages/SignIn'));
const SignUp = lazy(() => import('./pages/SignUp'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
// Loads alongside the tool it guards, under the same Suspense boundary.
const RequireAccount = lazy(() => import('./components/RequireAccount'));
const NotFound = lazy(() => import('./pages/NotFound'));
// Motorcycles, motorhomes, trailers and the other kinds past the cars.
const Vehicles = lazy(() => import('./pages/Vehicles'));
const VehicleRoute = lazy(() => import('./pages/VehicleRoute'));

/** What the tools behind a sign-in do, for the page that asks for one. */
const GARAGE_GIVES = [
  msg('Save cars from any page, and find them on any device you sign in on.'),
  msg('See how your shortlist differs, and which saved cars have recalls in Canada.'),
  msg('Compare saved cars side by side, or share the list with a link.'),
];
const VALUE_CHART_GIVES = [
  msg('Every car’s estimated value against its fuel use, on one chart.'),
  msg('Pick a square to see the cars in it, and open any of them.'),
];

/** An old address: the page at its new one, with the search and section kept. */
function MovedTo({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}

/** Outside the page frame, which has a loading boundary of its own (Layout). */
function RouteFallback() {
  return <LoadingScreen />;
}

function App() {
  useRecordVisit();
  return (
    <Router>
      <ScrollToTop />
      <ErrorBoundary>
        <div className="min-h-screen bg-black">
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              {/* Account sync is scoped to the app shell; the landing route
                  above never loads the sign-in client. */}
              <Route element={<AuthProvider />}>
                <Route element={<Layout />}>
                  <Route path="/browse" element={<Browse />} />
                  <Route path="/problems" element={<Problems />} />
                  <Route path="/problems/:area" element={<Problems />} />
                  <Route path="/recalls" element={<Recalls />} />
                  <Route path="/recalls/:month" element={<Recalls />} />
                  <Route path="/recall-report" element={<RecallReport />} />
                  <Route path="/recall-report/:year" element={<RecallReport />} />
                  <Route path="/investigations" element={<OpenInvestigations />} />
                  <Route path="/years-to-avoid" element={<YearsToAvoid />} />
                  <Route path="/years-to-avoid/:make/:model" element={<ModelYearsToAvoid />} />
                  <Route path="/best-used" element={<BestUsed />} />
                  <Route path="/best-used/:slug" element={<BestUsed />} />
                  <Route path="/explore/:category" element={<Explore />} />
                  <Route path="/vehicles/:category/:subcategory" element={<VehicleGrid />} />
                  <Route path="/car/:id" element={<CarDetail />} />
                  <Route path="/car/:id/checklist" element={<CarChecklist />} />
                  <Route path="/car/:id/window-card" element={<WindowCard />} />
                  <Route path="/makes" element={<MakesIndex />} />
                  <Route path="/makes/:make" element={<MakePage />} />
                  <Route path="/models/:make/:model/:year" element={<ModelYearPage />} />
                  <Route path="/models/:make/:model" element={<ModelPage />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/home" element={<MovedTo to="/search" />} />
                  {/* Open to visitors: the tools shoppers reach for first. */}
                  <Route path="/compare" element={<Compare />} />
                  <Route path="/compare/:pair" element={<Compare />} />
                  <Route path="/collection/:collectionId" element={<Collection />} />
                  {/* Three questions on what the records hold, in place of the old quiz,
                      whose answers were price bands on an estimate. */}
                  <Route path="/find" element={<Find />} />
                  <Route path="/smart-search" element={<Navigate to="/find" replace />} />
                  <Route
                    path="/garage"
                    element={
                      <RequireAccount tool={msg('your garage')} gives={GARAGE_GIVES}>
                        <DreamGarage />
                      </RequireAccount>
                    }
                  />
                  <Route path="/shared-garage" element={<SharedGarage />} />
                  {/* An old address, now Compare, which is open to everyone. */}
                  <Route path="/battle" element={<BattleMode />} />
                  <Route
                    path="/value-matrix"
                    element={
                      <RequireAccount tool={msg('the Value chart')} gives={VALUE_CHART_GIVES}>
                        <ValueMatrix />
                      </RequireAccount>
                    }
                  />
                  <Route path="/vin" element={<VinDecoder />} />
                  <Route path="/rental-check" element={<RentalCheck />} />
                  <Route path="/check-ad" element={<CheckAd />} />
                  <Route path="/car-seat-check" element={<SeatCheck />} />
                  <Route path="/install" element={<InstallApp />} />
                  <Route path="/vehicles" element={<Vehicles />} />
                  {/* Each kind at its own address: /motorcycles/harley-davidson/street-glide/2014.
                      Any other first word is a page not found (pages/VehicleRoute.tsx). */}
                  <Route path="/:kind" element={<VehicleRoute />} />
                  <Route path="/:kind/:make" element={<VehicleRoute />} />
                  <Route path="/:kind/:make/:model/:year?" element={<VehicleRoute />} />
                  <Route path="/methodology" element={<Methodology />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="/unsubscribe" element={<Unsubscribe />} />
                  <Route path="/account" element={<Account />} />
                  <Route path="/sign-in" element={<SignIn />} />
                  <Route path="/sign-up" element={<SignUp />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Route>
            </Routes>
          </Suspense>
        </div>
      </ErrorBoundary>
    </Router>
  );
}

export default App;
