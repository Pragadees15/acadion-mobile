declare module '@react-native-community/datetimepicker' {
  import * as React from 'react';
  import {ViewProps} from 'react-native';

  export type AndroidEvent = {type: string; nativeEvent?: any};

  export interface DateTimePickerProps extends ViewProps {
    value: Date;
    mode?: 'date' | 'time' | 'datetime';
    display?: 'default' | 'spinner' | 'clock' | 'calendar' | 'inline';
    is24Hour?: boolean;
    onChange?: (event: AndroidEvent, date?: Date) => void;
    minimumDate?: Date;
    maximumDate?: Date;
    minuteInterval?: number;
    neutralButtonLabel?: string;
  }

  export default class DateTimePicker extends React.Component<DateTimePickerProps> {}
}


