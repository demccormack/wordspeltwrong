class PagesController < ApplicationController
  def home
  end

  def kpis
  end

  def new_kpi
    @origin = params[:from] == "dashboard" ? :dashboard : :kpis
  end
end
