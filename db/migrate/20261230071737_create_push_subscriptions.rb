class CreatePushSubscriptions < ActiveRecord::Migration[8.1]
  def change
    create_table :push_subscriptions do |t|
      t.text :endpoint, null: false
      t.string :p256dh_key, null: false
      t.string :auth_key, null: false
      t.string :time_zone, null: false
      t.date :last_delivered_on

      t.timestamps
    end
    add_index :push_subscriptions, :endpoint, unique: true
  end
end
