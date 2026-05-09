import { Geolocation } from '@capacitor/geolocation';

export async function getUserLocation() {
  const permission = await Geolocation.requestPermissions();

  if (permission.location !== 'granted') {
    throw new Error('Location permission denied');
  }

  const position = await Geolocation.getCurrentPosition({
    enableHighAccuracy: true,
  });

  return {
    lat: position.coords.latitude,
    lng: position.coords.longitude,
  };
}