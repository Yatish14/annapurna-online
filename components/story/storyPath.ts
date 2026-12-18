// The film's script: one stop per scene, in scroll order. The camera flies through every `camera` point while
// turning to face every `lookAt` point; the captions come from the same list, so they always match the camera.
// The world: the shop stands at the middle (its open front faces +z, at z = 2), the road runs along x at z = 10.
// Units are metres, so a desk is 0.76 high and the camera at 1.6 is eye height.

export type Vec3 = [number, number, number];

export type Stop = {
  title: string;
  caption: string;
  camera: Vec3; // where the camera is at this stop
  lookAt: Vec3; // the point it faces
  services?: string[]; // the services this scene shows, as small chips under the caption
  // true: camera and lookAt are inside dad's car, measured from its middle (x forward, y up, z to its right),
  // and the camera rides along with it
  inCar?: boolean;
};

export const STOPS: Stop[] = [
  {
    title: "Annapurna Graphics & Internet",
    caption: "Every service you need, in one place. Scroll to step inside.",
    // Across the road, framing the whole shop front: the shutter, the signboard and the first floor
    camera: [0, 2.6, 13.5],
    lookAt: [0, 3.2, 2],
  },
  {
    title: "At the desk",
    caption: "Headphones on, forms, payments and bookings — one after another.",
    services: ["PAN card", "Voter ID", "Certificates", "Electricity bills", "Mobile recharge", "Passport", "Insurance", "e-Stamp"],
    // Inside, behind dad's right shoulder: the desk, both monitors and the services frame above them
    camera: [1.3, 1.95, -0.6],
    lookAt: [0, 1.05, -3.4],
  },
  {
    title: "Xerox & printing",
    caption: "Photocopies, printouts and lamination, quick and clear.",
    services: ["Xerox", "Printing", "Lamination"],
    // The back-left corner: the xerox, and the side table with the printer and laminator
    camera: [-1.1, 1.75, -1.4],
    lookAt: [-2.8, 0.9, -3.6],
  },
  {
    title: "Aadhaar & AEPS",
    caption: "Aadhaar services and cash withdrawal with just your fingerprint.",
    services: ["Aadhaar services", "AEPS cash withdrawal"],
    // Low and close, beside the chair: the fingerprint scanner on the right of the desk
    camera: [1.5, 1.4, -2.5],
    lookAt: [0.85, 0.85, -3.3],
  },
  {
    title: "Card payments",
    caption: "Credit card bills, and cash against your card at our counter.",
    services: ["Credit card services", "Card swipe"],
    // From behind the glass counter at the front right, looking at the card machine on it
    camera: [1.2, 1.6, -1.6],
    lookAt: [2.05, 1.05, -0.2],
  },
  {
    title: "Off to the road",
    caption: "Some customers need tickets. Some need a car.",
    // Out on the pavement: the white Carens parked in front of the shop, dad at the wheel
    camera: [2.5, 1.9, 5.2],
    lookAt: [8, 0.9, 8.4],
  },
  {
    title: "Tours & Travels",
    caption: "Cars for trips and tours, driven with care.",
    services: ["Car bookings", "Trips & tours"],
    // In the back seat behind dad, as he drives: his shoulder, the wheel, the gear stick and the road ahead
    camera: [-0.55, 1.3, 0.05],
    lookAt: [1.4, 1.0, 0.3],
    inCar: true,
  },
  {
    title: "Air, rail or road",
    caption: "Flights, trains, buses and APSRTC — we take care of the tickets.",
    services: ["Flights", "Trains", "Buses", "APSRTC"],
    // Watching the car drive away down the road
    camera: [34, 3, 15],
    lookAt: [42, 0.8, 8.4],
  },
  {
    title: "Let's get it done",
    caption: "Call 99498 10683, or walk in — we're open.",
    camera: [7, 6, 22],
    lookAt: [0, 1.5, 3],
  },
];

// Where stop `i` sits on the scroll, from 0 (top) to 1 (bottom): the stops are spread evenly
export const stopAt = (i: number) => i / (STOPS.length - 1);

// Dad's car: it waits in the lane nearest the shop, then drives off down the road (+x) between the "Off to the road"
// and "Air, rail or road" stops, easing away and slowing at the end. Car.tsx and the camera both use this.
export const CAR_LANE_Z = 8.4;
export const CAR_PARKED_X = 8;
export function carX(offset: number) {
  const t = Math.min(1, Math.max(0, (offset - stopAt(5)) / (stopAt(7) - stopAt(5))));
  return CAR_PARKED_X + 34 * t * t * (3 - 2 * t);
}
