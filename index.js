// The background sync must be defined before anything else, also when Android starts the app
// with no screen: hence this entry in front of expo-router's.
import "./src/sync/task";
import "./src/reminder/schedule";
import "expo-router/entry";
