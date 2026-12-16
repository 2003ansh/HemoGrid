import { useForm } from "react-hook-form";
import { BLOOD_GROUPS, fillMyLocation } from "../utils/helpers";

export function ProfileForm({ data, showDonor, showLocation = true, submit, pending }) {
  const { register, handleSubmit, setValue } = useForm({
    defaultValues: {
      name: data.name || "",
      email: data.email || "",
      address: data.address || "",
      longitude: data.location?.longitude ?? "",
      latitude: data.location?.latitude ?? "",
      bloodGroup: data.bloodGroup || "",
      available: Boolean(data.available),
    },
  });

  return (
    <form className="panel form" onSubmit={handleSubmit(submit)}>
      <div className="grid2">
        <label>
          Name
          <input {...register("name", { required: true })} />
        </label>
        <label>
          Email
          <input type="email" {...register("email")} />
        </label>
      </div>
      <label>
        Phone
        <input value={data.phone || ""} readOnly />
      </label>
      {showDonor && (
        <label>
          Blood group
          <select {...register("bloodGroup", { required: "Blood group is required" })}>
            <option value="">Select</option>
            {BLOOD_GROUPS.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </label>
      )}
      {showLocation && (
        <>
          <label>
            Address
            <input {...register("address")} />
          </label>
          <div className="grid2">
            <label>
              Longitude
              <input type="number" step="any" {...register("longitude")} />
            </label>
            <label>
              Latitude
              <input type="number" step="any" {...register("latitude")} />
            </label>
          </div>
          <button
            type="button"
            className="link"
            onClick={() =>
              fillMyLocation(({ longitude, latitude }) => {
                setValue("longitude", longitude);
                setValue("latitude", latitude);
              })
            }
          >
            Use my location
          </button>
        </>
      )}
      {showDonor && (
        <label className="check">
          <input type="checkbox" {...register("available")} /> Available to respond to requests
        </label>
      )}
      <button disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
    </form>
  );
}
