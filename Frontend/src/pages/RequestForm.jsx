import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { errorMessage } from "../services/api/client";
import { requestsApi, UNITS_BY_CATEGORY } from "../services/api/requests.api";
import { Shell } from "../components/Shell";
import { BLOOD_GROUPS, URGENCY, fillMyLocation, unwrap } from "../utils/helpers";

export function RequestForm() {
  const navigate = useNavigate();
  const preset = "BLOOD";
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: { category: preset, unit: UNITS_BY_CATEGORY[preset]?.[0] || "UNIT", urgency: "HIGH" },
  });
  const type = watch("category");
  const units = UNITS_BY_CATEGORY[type] || [];
  const categoryField = register("category", { required: true });

  const mutation = useMutation({
    mutationFn: requestsApi.create,
    onSuccess: (d) => {
      toast.success("Emergency request created.");
      navigate(`/requests/${unwrap(d).id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Shell>
      <div className="heading">
        <div>
          <p className="eyebrow">EMERGENCY REQUEST</p>
          <h1>Create a request</h1>
          <p>
            Blood requests are matched by blood group. ICU beds, general ward beds, and oxygen are
            requested from a specific hospital.
          </p>
        </div>
      </div>
      <form className="panel form" onSubmit={handleSubmit((v) => mutation.mutate(v))}>
        <label>
          Resource type
          <select
            {...categoryField}
            onChange={(event) => {
              categoryField.onChange(event);
              setValue("unit", UNITS_BY_CATEGORY[event.target.value][0]);
            }}
          >
            <option value="BLOOD">Blood</option>
          </select>
        </label>
        {type === "BLOOD" && (
          <label>
            Blood group
            <select {...register("bloodGroup", { required: "Blood group is required" })}>
              <option value="">Select</option>
              {BLOOD_GROUPS.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            {errors.bloodGroup && <em>{errors.bloodGroup.message}</em>}
          </label>
        )}
        <div className="grid2">
          <label>
            Required quantity
            <input
              type="number"
              min="1"
              {...register("quantity", { required: "Quantity is required", valueAsNumber: true })}
            />
            {errors.quantity && <em>{errors.quantity.message}</em>}
          </label>
          <label>
            Unit
            <select {...register("unit", { required: true })}>
              {units.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid2">
          <label>
            Urgency
            <select {...register("urgency", { required: true })}>
              {URGENCY.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </label>
          <label>
            Required by
            <input type="datetime-local" {...register("requiredBy", { required: "Required by is required" })} />
            {errors.requiredBy && <em>{errors.requiredBy.message}</em>}
          </label>
        </div>
        <label>
          Expires at
          <input type="datetime-local" {...register("expiresAt", { required: "Expiration is required" })} />
          {errors.expiresAt && <em>{errors.expiresAt.message}</em>}
        </label>
        <label>
          Address
          <input {...register("address", { required: "Address is required" })} placeholder="Where support is needed" />
          {errors.address && <em>{errors.address.message}</em>}
        </label>
        <div className="grid2">
          <label>
            Longitude
            <input
              type="number"
              step="any"
              {...register("longitude", { required: "Longitude is required", valueAsNumber: true })}
            />
          </label>
          <label>
            Latitude
            <input
              type="number"
              step="any"
              {...register("latitude", { required: "Latitude is required", valueAsNumber: true })}
            />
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
        <label>
          Additional information
          <textarea rows="4" {...register("description")} placeholder="Optional details for providers" />
        </label>
        <button disabled={mutation.isPending}>
          {mutation.isPending ? "Creating…" : "Create emergency request"}
        </button>
      </form>
    </Shell>
  );
}
