# Record the Flint Air demonstration

Use this as a speaking outline. Follow the order below, with the program already open. Before recording, replace the evaluation prompts with what the three participants actually said and did. Keep the .env file and real account information off screen.

1. **Introduce yourself.** “My name is Tyjah Banks. My project is Flint Air, a fictional Georgia airline reservation system. I’ll book two people from Albany to Savannah and show what happens to their seats when I cancel.”
2. **Problem and scope.** Open Problem_Definition.docx. Explain why two passengers should never receive the same seat. Describe the one-departure group booking and simulated payment.
3. **Database.** Show the diagram on page 2 of Problem_Analysis.docx. FL101 describes a route. A departure is one occurrence of FL101 at a time and on an aircraft. Point to booking, passenger and payment. Explain 1NF, 2NF and 3NF using the examples on page 3. Show the unique departure/active-seat index.
4. **Interface.** Open Solution_Synthesis.docx. Trace index.html → account.html → the passenger form → trips.html. Explain how the browser sends a POST to Node and how Node opens a MySQL transaction.
5. **Development.** Open the three Git tags and Codex_Log.md. Show the CLI fare function and its zero-passenger correction. Explain the difference between alpha’s fixed customer, beta’s account and cancellation features and the production admin desk.
6. **Live demonstration.** In a clean demo database, sign in as the demo customer. Search ABY to SAV, open FL101, enter two fictional passengers in different seats and confirm $159.00. Copy the booking reference. Open My bookings and retrieve it. In MySQL Workbench run the read-only query below before and after cancellation. Sign in as admin and demonstrate adding an airport or editing an unbooked fare.
7. **Evaluation.** Show the automated results and then each real participant’s task outcomes, ratings, comments and retest. Describe any unresolved difficulty honestly.
8. **Reflection.** In your own words, explain what you personally learned about separating a flight from a departure, debugging a timestamp and testing competing seat requests. Mention one skill you had to practice and one thing you would do differently.

~~~sql
SELECT b.ref,b.status,p.full_name,p.seat_no,p.active_seat,m.amount_cents,m.state
FROM booking b JOIN passenger p ON p.booking_id=b.id
JOIN payment m ON m.booking_id=b.id
WHERE b.ref='PASTE_REFERENCE_HERE';
~~~

## Finish your submission

- Have three people complete the worksheet in Test_and_Evaluation.docx. Include their actual feedback, your response and a retest if you change anything.
- Record yourself with the running app and database visible. Upload the video to YouTube as public or unlisted and verify the link opens.
- Use a new repository under Tbanks23 named **flint-air-reservations**. To publish from the included history, extract the ZIP. From its top folder use the commands below. Create the empty GitHub repository first, without a starter README. Use your own GitHub login.
- Add the two live URLs to Links.txt, your separate resume and the submission message. Copy the completed reports and Links.txt into the cloned repo, commit them, and push main. Keep the release tags. Rebuild the submission ZIP with the updated reports and links. The resume is submitted separately.
- Address the message to Dr. Owor. Suggested wording: “Hi Dr. Owor, attached are my Flint Air project ZIP and updated resume. My GitHub repository is [link], and my recorded presentation is [link]. Thank you, Tyjah Banks.”

~~~sh
git clone FlintAir-history.bundle FlintAir-publish
cd FlintAir-publish
git remote rename origin archive
git remote add origin https://github.com/Tbanks23/flint-air-reservations.git
git push -u origin main
git push origin --tags
~~~
