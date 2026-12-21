# FirstDue demo meeting notes — December 17, 2026

- **Meeting:** Product demo with FirstDue (another fire software company)
- **Recorded by:** Operator (Kankakee / Fire Ultimate)
- **Status:** Complete. Part 1 recorded December 18, 2026; Part 2 recorded December 20, 2026 (Chicago).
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

## 4. Part 2 notes (verbatim)

Added December 20, 2026 (Chicago). Copied exactly as written by the operator. Do not edit wording or fix typos here. Bullets are numbered P2-1 to P2-38 in section 2b for citing; the numbers are not part of the original notes.

- First due utilizes and AI assistant. It works by you talking into it so i can record your narrative. It transcribes a professional based narrative off of what you spoke. Additionally, it takes the information that you gave it and also populates the applicable fields in the NERIS report and EMS report.
- We need to prepopulate medication dosages when a drug is clicked. Example, if the user selects abulterol, the preset dose would be 2.5 mg. All doses would pre populate from Region VII and an admin would be able to update them and also choose to use or not to use them. Additionally, the admin can set the range, meaning if i typed 25 instead of 2.5, and the range was 2.0-3.0, it would be bolded and red to warn the user that an incorrect dose may have been typed in. For all prepopulated doses, the user has to acknowlede by clicking a checkbox next to the dose in the treatment.
- We currently utilize an admin "edit fields" to do conditionally required stuff. First due utilizes a workflow style, so for example, an admin can say anytime the call type is Chest pain, make x, y, z required etc.
- We need to add a Required Fields button like the NERIS has, and it is natively actived. Anything not required is hidden by default. When unchecked, this does not unhide things the admin has selected as hidden.
- In the EMS report, Incidents tab, Delays section, we need to have a "global" none/No Delay, so the user can click one box and all get clicked as non/No Delay that are active.
- The above mentioned about workflows, the admin can also require certain procedures
- We need to see what the rules are for the CMS level of BLS, ALS1, ALS2 etc so this can be auto assigned.
- First Due has an "exposures" section inside of the EMS report, Inspection report, NERIS report all that link back to the personnel section. An exposure is something the firefighter is exposed to or injured by etc, its so that an exposure can be linked to a specific call, incident, or inspection, and in their personnel view all exposures are listed.
- First Due has an awesome personnel view, that is significantly more built out than ours. I thought i had my video recording the entire time, but did not, so i will see if i can get access to see what that looks like
- Exposures are also on the command (Command 360)
- When an inspection is completed, but there were issues and needs a reinspection, it utilizes the same inspection number with a "-1" behind the original number, to indicate a reinspection. It keeps the dashboard clean.
- Are we NERIS 1.5 compliant? that is something first due mentioned that they were.
- First due has all protocols loaded into the system, and when the report is locked it automatically has an AI or something that does a QA/QM based on the protocol selected, so the person that does the documentation review can see it also. Its meant to assist the person doing the QM.
- Admin has the privelages to allow what fields in the EMS report can be changed in each point of the QM, whether it is a Documentation, Billing, Or clinical QM
- The AI that does the QA on reports gives a score based on how well the protocl was followed, times etc. There is also a scoring system that the Documentation and Clinical reviewer can assign. This all goes the individuals dashboard so they can see how they are doing. First due also says it can be used to give out awards at the end of the year to the personnel with the best scores on reports etc. May not be super useful, but something to work on implementing for the future.
- The above comment is called the score card, this also can be pulled into the analytics
- The mobile app can be used to request time off. This will be very important.
- First due has a function named "call shifts" that automatically will robo call or text individuals when there is an open spot for overtime or just an open spot. The call shifts utilizes the personnel profile to see the set qualifications etc. it is also set by groups (i dont remember exactly what their groups area was but i think it is similar to our groups also).
- After looking at a lot of first dues stuff, i realized we need to revamp our qualifications for scheduling. It is currently working and will be fine for now, but they are able to schedule and allow based on qualifications. Ours works as a heirarchy, which they way Kankakee works, the schedule works. But we do need to revamp ours. Additionally, we need to combine all of our "personnel" areas into a personnel management section. We have multiple areas (which we can also leave where there are) that allow us to edit personnel, whether it is schedule specific, general user access etc. First Due's personnel management section lets you do everything from that area. It is nice to have everything related to Lukas Gonda, for example, in one section. This is also where they set specific qualification the individual has that link to the schedule. So this is like a shared objective, that we will need to redesign the personnel management area and how the schedule checks for assignments etc.
- With the above statement, this will also require us to revamp how the apparatus assignments are set. I wish i had that video, they had something similar to our day block view, but was laid out slightly better, and split shifts were easier to do etc.
- The Call shift can automatically call based on the qualification needed. There is also a "smart" thing built in, that when the shift command clicks call shift, it first analyzes the day, to see what people can potentially be moved to a different assignment to open up a lower qualification for a potential to make more individuals eligible.
- We need to be able to define minimum staffing requirements. This again goes with the entire schedule revamp
- We have talked about a command type schedule view, First due also utilizes this, they call it the Shift Board and it is where the shift command goes 90% of the time to add and change update the schedule. I still think for us (Kankakee) what we have will work very well, but we will need to make some changes to how our scheduling logic works to fit all departments.
- They have a scheduling deputy for off roster personnel. It will show "violations" with are preset work limits for part timers ex, can work over 30 hrs a week etc.
- First due allows people to mark themselves as available on any day, this dispalays on the shift board somewhere, maybe in the scheduling deputy, so if there is an open shift, these individuals get called first, or notified first to fill an open shift
- There is also a "Job Board" that allows admin to pre-post scheduled overtime for holidays, special PR events etc so people can volunteer and pick them up, can also be used to schedule or view available comp time for prevention beauru etc.
- First Due integrates for vacation bidding. Kankakee does their vacation bidding once a year, starts with the senior member and they pick the nubmer of days they have available, they have a set time limit, then it goes to the next senior person. Some other departments do it where everyone has a 5 min time limit, they pick one day at a time starting with the most senior person.
- There is a bulk check for hose testing, scba flow testing etc. This integrates into their assests (we will have the same assests category eventually) so if 30 sections of hose were tested, all can be checked and given the same pass fail, test date etc.
- Bulk checks can be done for bottle hydro also
- Health and wellness module is all based on exposures and uses expsoure types. Can link to a report, inspection, training, and populates any information indluding times and additional personnel. It also adds to the personnel record
- Analaytics- they call it their ADHOC system. Uses first due (first in reports) that are basic templats. Can send reports via sftp ( i still dont know what this means). Can schedule reports to run on a frequency, every 6 months, every monday, after x numbers of a certain call type etc. can show when gear is expiring, hose is expring, if one scba bottle is up for hydro test, also shows how many others are due in the next 3 months, reports can be set to auto send to certain groups, individuals every week month etc.
- There is pivot tables built into the analytics
- Can embed reports on dashboards
- Can use multiple reports (adhoc) dashboards based on EMS, Fire Inspections. Basically, when they open the ADHOC (which we will call analytics) they can create and customize different dashboards, so they are preset; EMS, Maintenance, Fire Reporting, Injuries, Inpsections Etc so they click between these dashboards and all the information is present and prebuilt and pulls the most current data. This is a huge feature, and the analytics will play a major role in our ability to sell the end product at the officer/chief level
- Dashboards can be customized and sent to individuals ex: i set one for training records, overdue training etc, and can be set for all personnel, groups etc, and they can toggle through them on their dashboard page
- Some dashboards are set to compare side by side for ex: succesful intubations in the last 6 months and then show how many people attended an intubation training, and the success of intubations over the 6 months after the training etc. It is utilized as a "forecaster" tool to see what trainings may be needed etc. This forecaster pulls data from everywhere in the system, including their training module, so see what needs to be focused on each month or each quarter. This is a standard or default dashboard
- Most people utilize first watch which is a 3rd party app for data analysis and comparison. It sounds like first due used this as a base model and then created their own.

Operator's closing lines (Part 2):

> This summarizes all notes from my first due meeting. I still need to know what sftp is, what are pivot tables and how they help with analytics. I have access now to ESO's anayltics (called insights) and can send screen shots sometime of their prebuilt reports etc.
>
> We have a lot ahead of us, and now need to get these notes into the correct plans in the docs/plans/canvases and then start prioritizing what we need to get completed first. Remember i have multiple agents on branches and work trees running, so a lot of things can be completed simutaneously. Any work that should be completed first, that affects multiple areas, needs to be noted so we can tackle that first. I think there is already a shared type of plan for that.
>
> Dont mess this up, take your time, make the plan detailed etc. Make sure the live canvas is up to date when finished. If needed, compare the other most recently updated branches and see if their canvas plans they are utilizing have changed prior to updating.

---

## 5. Mapping to plans

_Empty until the plan session. For each bullet, record which canvas plan it goes to (existing or new), the step, and the date decided._
