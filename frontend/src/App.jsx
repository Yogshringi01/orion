import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ContributionForm from './components/ContributionForm';
import Home from './pages/Home';
import Location from './pages/Location';
import Map from './pages/Map';
import Profile from './pages/Profile';

function ContributionRoute() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const initialLocationId = searchParams.get('locationId') || '';

  return <ContributionForm initialLocationId={initialLocationId} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/map" element={<Map />} />
      <Route path="/contribute" element={<ContributionRoute />} />
      <Route path="/location/:id" element={<Location />} />
      <Route path="/profile/:username" element={<Profile />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
