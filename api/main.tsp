import "@typespec/http";
import "@typespec/openapi";
import "@typespec/json-schema";

using Http;
using OpenAPI;

/** Call booking: guests book free slots in the owner's calendar without sign-up. */
@service(#{ title: "Call booking API" })
@info(#{ version: "0.1.0" })
@route("/api")
namespace CallBooking;

/** Liveness of the service. */
model Health {
  status: "ok";
}

/** A call template the owner offers to guests. */
model EventType {
  /** Readable identifier chosen by the owner; part of the booking link. */
  @pattern("^[a-z0-9]+(-[a-z0-9]+)*$")
  @minLength(3)
  @maxLength(50)
  id: string;

  @minLength(1)
  @maxLength(100)
  title: string;

  @minLength(1)
  @maxLength(1000)
  description: string;

  /** Call length; a multiple of the 15-minute slot step. */
  @minValue(15)
  @maxValue(240)
  @JsonSchema.multipleOf(15)
  durationMinutes: int32;
}

/** Day of the week. */
enum Weekday {
  monday,
  tuesday,
  wednesday,
  thursday,
  friday,
  saturday,
  sunday,
}

/** Daily working hours in the owner time zone, as `HH:MM`. */
model WorkingHours {
  @pattern("^([01][0-9]|2[0-3]):[0-5][0-9]$")
  start: string;

  @pattern("^([01][0-9]|2[0-3]):[0-5][0-9]$")
  end: string;
}

/** The calendar owner and the fixed schedule rules guests book against. */
model Owner {
  name: string;

  /** IANA time zone of working hours and of the booking window days, for example `Europe/Moscow`. */
  timeZone: string;

  /** Days with working hours, from Monday. */
  workingDays: Weekday[];

  workingHours: WorkingHours;

  /** Interval between possible slot starts. */
  slotStepMinutes: int32;

  /** Calendar days in the booking window, today included. */
  bookingWindowDays: int32;
}

/** Free time a guest can book: the half-open range `[startAt, endAt)`. */
model Slot {
  startAt: utcDateTime;
  endAt: utcDateTime;
}

/** Free slots of an event type in the current booking window. */
model EventTypeSlots {
  /** IANA time zone of the owner, the same as `Owner.timeZone`. */
  timeZone: string;

  /** Start of the first day of the booking window in the owner time zone. */
  windowStart: utcDateTime;

  /** Start of the day after the last day of the booking window, exclusive. */
  windowEnd: utcDateTime;

  /** Free slots ordered by start. */
  slots: Slot[];
}

/** A field of the request that failed validation. */
model FieldError {
  /** Path of the field, for example `title`. */
  field: string;

  message: string;
}

/** Error body shared by every endpoint (RFC 9457 problem details). */
model Problem {
  /** HTTP status code, repeated from the response. */
  status: int32;

  /** Machine-readable error code, for example `validation_error`. */
  code: string;

  /** Short human-readable summary. */
  title: string;

  /** Explanation of this occurrence. */
  detail: string;

  fieldErrors?: FieldError[];
}

/** Error response with a `Problem` body. */
@error
model ProblemResponse<Status extends int32> {
  @statusCode statusCode: Status;
  @header contentType: "application/problem+json";
  @body body: Problem;
}

/** The request does not match the contract: `validation_error`. */
model BadRequest is ProblemResponse<400>;

/** The requested resource does not exist. */
model NotFound is ProblemResponse<404>;

/** The request conflicts with stored data, for example a taken id. */
model Conflict is ProblemResponse<409>;

@route("/health")
@tag("health")
interface HealthApi {
  @summary("Check that the service is up")
  @get
  @operationId("getHealth")
  get(): Health;
}

@route("/owner")
@tag("owner")
interface OwnerApi {
  @summary("Get the owner and the schedule rules")
  @get
  @operationId("getOwner")
  get(): Owner;
}

@route("/event-types")
@tag("event-types")
interface EventTypes {
  @summary("List event types ordered by title")
  @get
  @operationId("listEventTypes")
  list(): EventType[];

  /** `409 event_type_exists` when another event type already has this id. */
  @summary("Create an event type")
  @post
  @operationId("createEventType")
  create(@body eventType: EventType): {
    @statusCode statusCode: 201;
    @body body: EventType;
  } | BadRequest | Conflict;

  /** `404 event_type_not_found` when no event type has this id. */
  @summary("Get an event type")
  @get
  @operationId("getEventType")
  read(@path id: EventType.id): EventType | BadRequest | NotFound;

  /** `404 event_type_not_found` when no event type has this id. */
  @summary("List free slots of an event type in the booking window")
  @get
  @route("{id}/slots")
  @operationId("listEventTypeSlots")
  slots(@path id: EventType.id): EventTypeSlots | BadRequest | NotFound;
}
