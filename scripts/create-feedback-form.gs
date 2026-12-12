/**
 * Creates the Code2Coder feedback Google Form in your Google Drive.
 *
 * How to run (about a minute):
 *   1. Go to https://script.google.com and click "New project".
 *   2. Replace the code there with this whole file.
 *   3. Click Run (function: createFeedbackForm) and allow the permissions.
 *   4. Open View > Logs (or the Execution log). Copy the "Share link".
 *   5. Paste it into FEEDBACK_FORM_URL_DEFAULT in utils/feedback.ts.
 *
 * Responses go to the form's Responses tab. Click "Link to Sheets" there
 * if you want them in a spreadsheet.
 */
function createFeedbackForm() {
  var form = FormApp.create('Code2Coder Feedback');
  form
    .setTitle('Code2Coder Feedback')
    .setDescription(
      'Thanks for trying Code2Coder! This takes about 2 minutes. ' +
      'Your answers help us make the site better for students and teachers. ' +
      'Your name and email are not collected.'
    )
    .setCollectEmail(false)
    .setAllowResponseEdits(false)
    .setProgressBar(true)
    .setConfirmationMessage('Thank you! Your feedback helps us improve Code2Coder.');

  // --- About you ---
  form.addSectionHeaderItem().setTitle('About you');

  form.addMultipleChoiceItem()
    .setTitle('Are you a student or a teacher?')
    .setChoiceValues(['Student', 'Teacher', 'Parent / guardian', 'School administrator'])
    .showOtherOption(true)
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('What is your age range?')
    .setChoiceValues(['Under 13', '13-15', '16-18', '19-24', '25-34', '35-44', '45-54', '55+', 'Prefer not to say'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('If you are a student, what grade are you in?')
    .setChoiceValues(['Grade 6 or below', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12', 'College / university', 'Not a student'])
    .setRequired(false);

  form.addMultipleChoiceItem()
    .setTitle('How much coding experience did you have before Code2Coder?')
    .setChoiceValues(['None', 'A little (tried it a few times)', 'Some (took a class or made small projects)', 'A lot'])
    .setRequired(true);

  // --- Your experience ---
  form.addPageBreakItem().setTitle('Your experience');

  form.addScaleItem()
    .setTitle('Overall, how would you rate Code2Coder?')
    .setBounds(1, 10)
    .setLabels('Poor', 'Excellent')
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Would you use this website (again)?')
    .setChoiceValues(['Yes, definitely', 'Probably', 'Not sure', 'Probably not', 'No'])
    .setRequired(true);

  form.addScaleItem()
    .setTitle('How easy is the site to use?')
    .setBounds(1, 5)
    .setLabels('Very hard', 'Very easy')
    .setRequired(true);

  form.addScaleItem()
    .setTitle('How likely are you to recommend Code2Coder to a friend or colleague?')
    .setBounds(0, 10)
    .setLabels('Not at all likely', 'Extremely likely')
    .setRequired(false);

  form.addCheckboxItem()
    .setTitle('Which features have you used? (check all that apply)')
    .setChoiceValues([
      'Lessons / courses',
      'Practice problems',
      'Playground (code editor)',
      'AI tutor / chat',
      'Classroom & assignments',
      'Stars, badges & Star Market',
      'Leaderboard',
      'Python reference',
    ])
    .showOtherOption(true)
    .setRequired(false);

  form.addParagraphTextItem()
    .setTitle('What do you like most about Code2Coder?')
    .setRequired(false);

  // --- Improvements ---
  form.addPageBreakItem().setTitle('Improvements');

  form.addParagraphTextItem()
    .setTitle('What should we improve?')
    .setHelpText('Anything confusing, missing, slow or annoying.')
    .setRequired(false);

  form.addParagraphTextItem()
    .setTitle('Did you run into any bugs or problems? If so, what happened?')
    .setRequired(false);

  form.addParagraphTextItem()
    .setTitle('Any other comments?')
    .setRequired(false);

  Logger.log('Share link (paste into utils/feedback.ts): ' + form.getPublishedUrl());
  Logger.log('Edit link (for you): ' + form.getEditUrl());
}
