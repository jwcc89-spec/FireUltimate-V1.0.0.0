# FirstDue demo meeting notes — December 17, 2026

- **Meeting:** Product demo with FirstDue (another fire software company)
- **Recorded by:** Operator (Kankakee / Fire Ultimate)
- **Status:** Part 1 of 2. Part 2 to be added by the operator.
- **Branch when recorded:** `feature/demo-modules`
- **Purpose:** Source input for adjusting existing canvas plans (`docs/plans/canvases/`) and creating new ones. When a plan step comes from these notes, cite this file and the bullet. If the operator does not remember the context of a question, agents pull the exact wording from here.

---

## 1. Verbatim notes (Part 1)

Copied exactly as written by the operator. Do not edit wording or fix typos here.

- They have a "command board" that pops up when when an apparatus clicks the command button when they get on scene on the tablet (this will most likely fit into the mobile app plan). The command board we can go into specifics later, but it has bench marks on the side, lets the user drag and drop apparatus as they arrive on scene, it starts timers for PAR, how long they were in the IDLH atmosphere, can auto populate staging apparatus if the Staging officer is also using it, can auto populate apparatus on scene (if not using this app) based on box cards. The section to drag and drop are customizable, but there will be a template that has boxes for primary fire attack, search, RIT, rehab, secondary fire attack, ON Deck companies etc. A second template will be divided by divisions with Alpha, Bravo, Charlie, Delta etc. I can get screen shots of our dry erase command board because it is basically the same thing. When the apparatus is dragged into an area, it shows the crews and they can be split if needed if a truck has 4 people, some commands split and have 2 go do OV (outside ventilation) and 2 other for primary search. All the information utilized in the command board (im going to call this feature Command 360) can also dump into NERIS somehow.
- They said they integrate with CAD via an pull xml and sftp feed, what is this and is it something we can integrate to get live or updated CAD information instead of just the initial email we get?
- In their map markers, they utilize specific colored geo fences to show sprinkler zones, pre planned attack zones etc. They have a type of linear dashboard pop up while on the map view to show their quick markers, and they have a little more user friendly view when a map marker is selected. (see attached screen shots). This information id like to consider part of a "quick" pre-plan. Im trying to determine different "modules" that will get added to the program based on what the end tenant purchases. This quick pre-plan will be included with the basic CAD, map view etc and we will have the full pre-plan part of the "fire prevention package"
- First due utilizes an AI generator, you speak into it as you would be writing your narrative, and it takes the information, processes it, and can prepopulate the fields in the NERIS report or the NEMSIS report based on what the AI generator picked up.
- In the mobile app, need to have a quick add button while on scene to quick add preplan information, that can be entered properly later, can enter contact information, building size, hazards etc. Basically this creates a "ticket" inside of the preplans that lets someone know to enter the information properly. Pictures can also be directly uploaded into a preplan or this "quick add" from the app while on scene.
- First due has a preplan organizer, i dont remember exactly how it works and thought i grabbed a screen shot but i didnt, i just added it to my notes. I know it allows the leader of the fire prevention to assign inspections or preplans to teams or apparatus or individuals, but not sure much else what it does
- We use a RED BOX system at Kankakee, that shows floor preplans, occupancy lists for high rises etc. While i was going thorugh the demo with First Due i had a thought that an area inside the command 360 could replace our red box system possibly. Again just a note and not sure how this would work
- Inside the inspections there is also a "log" that you can add notes of previous contacts at the residence, basically it can pull information from a NERIS report if someone adds a person/owner and contact information associated with an address that wasnt there previously and puts the inspection or preplan in a "review" status so someone can confirm the information, or maybe it even auto updates.
- In the EMS report they have a sort of Rapid Intervention Tools for procedures. Basically if we report that we started an IV, it knows we used the iv catheter, start kit, lock kit etc and gives a restock list. Will be mostly helpful on full arrests etc.
- For fire inspections, when an item is failed, the inspector has to reference a code iwith it (IFC 1057.7) etc
- In the mobile app and desktop app, first due has a section that an apparatus (when logged in as that apparatus) can update the respective apparatus narrative and apparatus actions taken if departments utilize this section (we currently have these areas built out in the NERIS report under resources, jsut dont have anything built to complete these 2 sections from the mobile app)
- The occupancy or property record can auto pull information into the NERIS like construction type, sqft etc from a past inspection if there are applicable NERIS fields: it basically will allow them to sync together.

Operator's closing line:

> This is about half of the notes, ill add the rest tomorrow, and then ill give you a chance to ask questions so we can add these all to a plan, or create new plans as needed and then we can go through plans and prioritize what needs to be completed first.

### Screenshots (FirstDue demo, Walmart, 505 Riverstone Parkway, Kankakee)

Map view with the quick pre-plan marker strip (pre-plan, premise note, consideration, contact, Knox, FDC, FACP, shut-off and location markers), attached documents, and "Occupancy Details":

![Map view with quick marker strip](assets/2026-12-17-firstdue/map-view-quick-marker-strip.jpg)

FDC marker popup (type, last test date, address, photo):

![FDC marker popup](assets/2026-12-17-firstdue/fdc-marker-popup.jpg)

Alarm Panel marker popup (panel type, location, annunciator location, code, address, photo):

![Alarm panel marker popup](assets/2026-12-17-firstdue/alarm-panel-marker-popup.jpg)

---

## 2. Terms the operator introduced

An index only. The meaning is whatever the verbatim notes above say.

| Term | Where in notes |
|------|----------------|
| Command 360 (command board) | Bullet 1; also bullet 7 (RED BOX) |
| CAD XML pull / SFTP feed | Bullet 2 |
| Quick pre-plan (basic package: CAD, map view) | Bullet 3 |
| Full pre-plan ("fire prevention package") | Bullet 3 |
| Modules by what the tenant purchases | Bullet 3 |
| AI narrative generator to NERIS / NEMSIS | Bullet 4 |
| Quick add pre-plan "ticket" (mobile) | Bullet 5 |
| Pre-plan organizer (assign inspections/pre-plans) | Bullet 6 |
| RED BOX replacement | Bullet 7 |
| Inspection contact log / review status | Bullet 8 |
| EMS procedure restock list | Bullet 9 |
| Inspection failed-item code reference | Bullet 10 |
| Apparatus narrative and actions from mobile | Bullet 11 |
| Property / occupancy to NERIS sync | Bullet 12 |

---

## 3. Open questions for the operator

_Empty until Part 2 is added. Agents add questions here during the question round._

---

## 4. Part 2 notes

_Placeholder. Operator adds the remaining notes here (verbatim)._

---

## 5. Mapping to plans

_Empty until the plan session. For each bullet, record which canvas plan it goes to (existing or new), the step, and the date decided._
