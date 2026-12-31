namespace :push_notifications do
  desc "Send any daily flattening reminders that are due"
  task deliver: :environment do
    FlatteningReminder.deliver_due
  end

  desc "Send daily flattening reminders as they fall due, every few minutes, until stopped"
  task schedule: :environment do
    loop do
      begin
        FlatteningReminder.deliver_due
      rescue StandardError => error
        Rails.logger.error("Flattening reminder run failed: #{error.class}: #{error.message}")
      end
      sleep FlatteningReminder::DELIVERY_INTERVAL.to_i
    end
  end
end
