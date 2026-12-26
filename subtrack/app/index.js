// A wipe that was cut short is finished first, before anything reads what's saved.
try {
  require('./src/data/wipe-mark').finishWipe();
} catch (e) {
  console.warn('[wipe] could not finish', String(e));
}

// The app's entry. Background work must be registered before anything else loads, because
// Android can start the app with no screen just to run it:
// - "SubtrackPaymentSms": a payment text arrived (modules/sms-inbox PaymentSmsReceiver).
// - "SubtrackPaymentNotification": a MoMo or bank app posted a payment alert (modules/payment-notifications).
// - "subtrack-background-check": the scheduled check for new Gmail receipts and queued alerts.
// Android only: the web preview has none of these.
if (process.env.EXPO_OS === 'android') {
  const { AppRegistry } = require('react-native');
  const BackgroundTask = require('expo-background-task');
  const TaskManager = require('expo-task-manager');

  TaskManager.defineTask('subtrack-background-check', async () => {
    try {
      await require('./src/data/background').backgroundCheck();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });

  AppRegistry.registerHeadlessTask('SubtrackPaymentSms', () => (data) => require('./src/data/background').paymentTextArrived(data));
  AppRegistry.registerHeadlessTask('SubtrackPaymentNotification', () => (data) => require('./src/data/background').paymentNotificationArrived(data));
}

require('expo-router/entry');
