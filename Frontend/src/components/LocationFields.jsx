export function LocationFields({ longitude, latitude, required = true }) {
  return (
    <div className="grid2">
      <label>
        Longitude
        <input name="longitude" type="number" step="any" required={required} defaultValue={longitude ?? ""} />
      </label>
      <label>
        Latitude
        <input name="latitude" type="number" step="any" required={required} defaultValue={latitude ?? ""} />
      </label>
    </div>
  );
}
